#version 300 es
precision highp float;

in vec3 outNormal;
in vec3 outFragPos;

uniform vec3 cameraPos;
uniform vec3 lightPosition;
uniform vec3 lightColor;
uniform vec3 baseColor;
uniform float shininess;
/** 0 = 风氏（反射向量），1 = Blinn-Phong（半程向量） */
uniform int specularMode;
/** 1 = 只输出镜面项，便于观察硬截断 */
uniform int specularOnly;

out vec4 fragmentColor;

void main() {
	vec3 normal = normalize(outNormal);
	vec3 lightDir = normalize(lightPosition - outFragPos);
	vec3 viewDir = normalize(cameraPos - outFragPos);

	float distance = length(lightPosition - outFragPos);
	float attenuation = 1.0 / (1.0 + 0.09 * distance + 0.032 * distance * distance);

	vec3 ambient = 0.12 * baseColor;
	float diffuseFactor = max(dot(normal, lightDir), 0.0);
	vec3 diffuse = diffuseFactor * baseColor * lightColor * attenuation;

	float specularFactor;
	if (specularMode == 1) {
		// 半程向量：光源方向与观察方向的角平分线
		vec3 halfwayDir = normalize(lightDir + viewDir);
		specularFactor = pow(max(dot(normal, halfwayDir), 0.0), shininess);
	} else {
		// 风氏：观察方向与镜面反射方向的夹角
		vec3 reflectDir = reflect(-lightDir, normal);
		specularFactor = pow(max(dot(viewDir, reflectDir), 0.0), shininess);
	}
	vec3 specular = specularFactor * lightColor * attenuation;

	if (specularOnly == 1) {
		fragmentColor = vec4(specular, 1.0);
		return;
	}

	fragmentColor = vec4(ambient + diffuse + specular, 1.0);
}
