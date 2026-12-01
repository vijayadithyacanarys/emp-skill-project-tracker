import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getProjects() {
  return getList('/projects/')
}

export async function getProjectById(projectId) {
  const response = await axiosInstance.get(`/projects/${projectId}`)
  return response.data
}

export async function createProject(projectData) {
  const response = await axiosInstance.post('/projects/', projectData)
  return response.data
}

export async function updateProject(projectId, projectData) {
  const response = await axiosInstance.put(
    `/projects/${projectId}`,
    projectData,
  )
  return response.data
}

export async function deleteProject(projectId) {
  await axiosInstance.delete(`/projects/${projectId}`)
}

export async function getProjectRequiredSkills(projectId) {
  return getList(`/projects/${projectId}/required-skills/`)
}

export async function addProjectRequiredSkill(projectId, requirementData) {
  const response = await axiosInstance.post(
    `/projects/${projectId}/required-skills/`,
    requirementData,
  )
  return response.data
}

export async function updateProjectRequiredSkill(
  projectId,
  skillId,
  requirementData,
) {
  const response = await axiosInstance.patch(
    `/projects/${projectId}/required-skills/${skillId}`,
    requirementData,
  )
  return response.data
}

export async function removeProjectRequiredSkill(projectId, skillId) {
  await axiosInstance.delete(
    `/projects/${projectId}/required-skills/${skillId}`,
  )
}

export async function getProjectManagers(projectId) {
  return getList(`/projects/${projectId}/managers`)
}

export async function assignProjectManager(projectId, managerId) {
  const response = await axiosInstance.post(
    `/projects/${projectId}/managers`,
    { manager_id: managerId },
  )
  return response.data
}

export async function removeProjectManager(projectId, managerId) {
  await axiosInstance.delete(`/projects/${projectId}/managers/${managerId}`)
}
