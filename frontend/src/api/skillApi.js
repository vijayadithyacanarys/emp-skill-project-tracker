import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getSkills() {
  return getList('/skills/')
}

export async function getSkillById(skillId) {
  const response = await axiosInstance.get(`/skills/${skillId}`)
  return response.data
}

export async function createSkill(skillData) {
  const response = await axiosInstance.post('/skills/', skillData)
  return response.data
}

export async function updateSkill(skillId, skillData) {
  const response = await axiosInstance.put(`/skills/${skillId}`, skillData)
  return response.data
}

export async function deleteSkill(skillId) {
  await axiosInstance.delete(`/skills/${skillId}`)
}

export async function getProjectsRequiringSkill(skillId) {
  return getList(`/skills/${skillId}/required-projects/`)
}
