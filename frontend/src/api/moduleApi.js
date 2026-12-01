import axiosInstance from './axiosInstance'

async function getList(endpoint, params) {
  const response = await axiosInstance.get(endpoint, { params })
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getModules(params = undefined) {
  return getList('/modules/', params)
}

export async function getActiveModules() {
  return getList('/modules/active')
}

export async function getMySkillGapModules() {
  return getList('/modules/my/skill-gaps')
}

export async function getModuleById(moduleId) {
  const response = await axiosInstance.get(`/modules/${moduleId}`)
  return response.data
}

export async function createModule(moduleData) {
  const response = await axiosInstance.post('/modules/', moduleData)
  return response.data
}

export async function updateModule(moduleId, moduleData) {
  const response = await axiosInstance.patch(
    `/modules/${moduleId}`,
    moduleData,
  )
  return response.data
}

export async function activateModule(moduleId) {
  const response = await axiosInstance.post(`/modules/${moduleId}/activate`)
  return response.data
}

export async function deactivateModule(moduleId) {
  const response = await axiosInstance.post(`/modules/${moduleId}/deactivate`)
  return response.data
}
