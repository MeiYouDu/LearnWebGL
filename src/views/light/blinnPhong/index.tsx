// Phong / Blinn-Phong 镜面项左右对比 demo
import {
	Camera,
	FPSControl,
	Geometry,
	GeometryInstance,
	Material,
	PNTAttribPointer,
	Scene,
	Shader,
} from "@/helperv1";
import { Slider, Switch } from "antd";
import { mat4, vec3 } from "gl-matrix";
import { useEffect, useRef, useState } from "react";
import { createSpherePNT } from "./geometry";
import specularFrag from "./specular.frag";
import specularVert from "./specular.vert";

// 场景参数：两个球并排，相机正对
const SPHERE_RADIUS = 1.25;
const PHONG_SPHERE_X = -1.5;
const BLINN_SPHERE_X = 1.5;
const CAMERA_POSITION = vec3.fromValues(0, 0.2, 7);

// 光源绕 Y 轴在球体前方划圆，高光会随光源一起移动
const LIGHT_ORBIT_RADIUS = 4.2;
const LIGHT_HEIGHT = 2.6;
const LIGHT_ORBIT_SPEED = 0.45;
const INITIAL_LIGHT_ANGLE = 0.9;

const BASE_COLOR = vec3.fromValues(0.5, 0.52, 0.56);
const LIGHT_COLOR = vec3.fromValues(1, 0.96, 0.9);

// 0 = Phong（反射向量），1 = Blinn-Phong（半程向量）
const PHONG_MODE = 0;
const BLINN_PHONG_MODE = 1;
// 相同指数下 Blinn 的高光更宽，对齐时把指数放大 4 倍
const ALIGN_EXPONENT_SCALE = 4;

interface DemoSettings {
	shininess: number;
	alignExponent: boolean;
	specularOnly: boolean;
	autoRotate: boolean;
}

interface LightState {
	angle: number;
	lastTime: number;
}

/**
 * 每帧推进一次光源角度。
 * 两个材质各自调用 uniformsSetter，用 lastTime 保证一帧只前进一步。
 */
function nextLightPosition(state: LightState, autoRotate: boolean) {
	const now = performance.now();
	if (state.lastTime === 0) state.lastTime = now;
	const delta = Math.min((now - state.lastTime) / 1000, 0.1);
	state.lastTime = now;
	if (autoRotate) state.angle += delta * LIGHT_ORBIT_SPEED;

	return vec3.fromValues(
		Math.cos(state.angle) * LIGHT_ORBIT_RADIUS,
		LIGHT_HEIGHT,
		Math.sin(state.angle) * LIGHT_ORBIT_RADIUS,
	);
}

/**
 * 镜面项材质：两个球共用同一份 shader 代码，只有 specularMode 与指数不同。
 * uniformsSetter 每帧调用，因此光源角度、UI 参数都通过 ref 实时读取。
 */
function createSpecularMaterial(
	mode: number,
	settingsRef: { current: DemoSettings },
	lightStateRef: { current: LightState },
) {
	return new Material({
		shader: new Shader(specularVert, specularFrag),
		uniformsSetter(...[, material]) {
			const settings = settingsRef.current;
			const lightPosition = nextLightPosition(lightStateRef.current, settings.autoRotate);
			const exponent =
				mode === BLINN_PHONG_MODE && settings.alignExponent
					? settings.shininess * ALIGN_EXPONENT_SCALE
					: settings.shininess;

			material.setVec3(lightPosition, "lightPosition");
			material.setVec3(LIGHT_COLOR, "lightColor");
			material.setVec3(BASE_COLOR, "baseColor");
			material.setFloat(exponent, "shininess");
			material.setInt(mode, "specularMode");
			material.setInt(settings.specularOnly ? 1 : 0, "specularOnly");
		},
	});
}

export default function BlinnPhongDemo() {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	const [shininess, setShininess] = useState(8);
	const [alignExponent, setAlignExponent] = useState(true);
	const [specularOnly, setSpecularOnly] = useState(false);
	const [autoRotate, setAutoRotate] = useState(true);

	const settingsRef = useRef<DemoSettings>({
		shininess,
		alignExponent,
		specularOnly,
		autoRotate,
	});
	const lightStateRef = useRef<LightState>({
		angle: INITIAL_LIGHT_ANGLE,
		lastTime: 0,
	});

	useEffect(() => {
		settingsRef.current = { shininess, alignExponent, specularOnly, autoRotate };
	}, [shininess, alignExponent, specularOnly, autoRotate]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const camera = new Camera({
			position: CAMERA_POSITION,
			front: vec3.fromValues(0, 0, -1),
		});
		const scene = new Scene({
			canvas,
			control: new FPSControl({ camera, speed: 0.1 }),
		});

		// 两个球共用一份几何体，差异全部在材质的镜面项上
		const sphere = createSpherePNT({
			radius: SPHERE_RADIUS,
			widthSegments: 64,
			heightSegments: 32,
		});
		const geometry = new Geometry({
			attributes: sphere.attributes,
			indices: sphere.indices,
			vertexAttribPointer: PNTAttribPointer,
		});

		const phongSphere = new GeometryInstance({
			geometry,
			material: createSpecularMaterial(PHONG_MODE, settingsRef, lightStateRef),
			matrix: mat4.fromTranslation(mat4.create(), vec3.fromValues(PHONG_SPHERE_X, 0, 0)),
		});
		const blinnPhongSphere = new GeometryInstance({
			geometry,
			material: createSpecularMaterial(BLINN_PHONG_MODE, settingsRef, lightStateRef),
			matrix: mat4.fromTranslation(mat4.create(), vec3.fromValues(BLINN_SPHERE_X, 0, 0)),
		});
		scene.add(phongSphere);
		scene.add(blinnPhongSphere);

		return () => {
			try {
				scene.dispatch();
			} catch (e) {
				console.log(e);
			}
		};
	}, []);

	const blinnExponent = alignExponent ? shininess * ALIGN_EXPONENT_SCALE : shininess;

	return (
		<div className="relative h-full w-full overflow-hidden">
			<canvas ref={canvasRef} className="block h-full w-full" />

			{/* 左右标签：对应两个球在画面中的位置 */}
			<div className="pointer-events-none absolute left-[35%] top-6 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] tracking-wide text-white/70 backdrop-blur-sm">
				Phong · reflect
			</div>
			<div className="pointer-events-none absolute left-[65%] top-6 -translate-x-1/2 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1 text-[11px] tracking-wide text-cyan-100 backdrop-blur-sm">
				Blinn-Phong · halfway
			</div>

			<div className="absolute left-4 top-4 flex w-80 flex-col gap-3 rounded-2xl border border-white/10 bg-[rgba(9,12,16,0.88)] p-4 text-white shadow-[0_10px_40px_rgba(0,0,0,0.55)] backdrop-blur-md">
				<div className="flex items-center gap-2">
					<span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
					<h2 className="text-sm font-semibold tracking-wide">
						镜面项对比{" "}
						<span className="font-normal text-white/45">Phong / Blinn-Phong</span>
					</h2>
				</div>
				<p className="text-xs leading-relaxed text-white/55">
					同一光源、同一组参数，左边用观察方向与反射方向的夹角，右边用半程向量。把反光度调小，观察左边高光边缘的硬截断。
				</p>

				<div>
					<div className="flex items-center justify-between text-[11px] text-white/55">
						<span>反光度 shininess</span>
						<span className="font-mono tabular-nums text-cyan-200">{shininess}</span>
					</div>
					<Slider
						className="!my-1"
						min={1}
						max={128}
						step={1}
						value={shininess}
						onChange={setShininess}
						tooltip={{ open: false }}
						railStyle={{ background: "rgba(255,255,255,0.14)" }}
						trackStyle={{ background: "#22d3ee" }}
					/>
				</div>

				<div className="flex items-center justify-between text-xs">
					<span className="text-white/70">
						对齐高光强度 <span className="text-white/35">Blinn ×4</span>
					</span>
					<Switch size="small" checked={alignExponent} onChange={setAlignExponent} />
				</div>
				<div className="flex items-center justify-between text-xs">
					<span className="text-white/70">只显示镜面项</span>
					<Switch size="small" checked={specularOnly} onChange={setSpecularOnly} />
				</div>
				<div className="flex items-center justify-between text-xs">
					<span className="text-white/70">自动旋转光源</span>
					<Switch size="small" checked={autoRotate} onChange={setAutoRotate} />
				</div>

				<div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5 font-mono text-[11px] leading-relaxed text-white/50">
					<div>Phong&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;p = {shininess}</div>
					<div>
						Blinn-Phong p = {blinnExponent}
						{alignExponent ? "（×4 对齐）" : "（相同指数）"}
					</div>
				</div>
				<div className="text-[11px] text-white/35">拖拽画布旋转视角 · 滚轮前后移动</div>
			</div>
		</div>
	);
}
