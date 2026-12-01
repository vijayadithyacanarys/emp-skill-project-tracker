import axiosInstance from './axiosInstance'

export async function getEmployeeSkills(employeeId) {
  const response = await axiosInstance.get(`/employees/${employeeId}/skills/`)
  if (!Array.isArray(response.data)) {
    throw new Error(
      `Unexpected response from /employees/${employeeId}/skills/.`,
    )
  }
  return response.data
}

export async function getEmployeeSkill(employeeId, skillId) {
  const response = await axiosInstance.get(
    `/employees/${employeeId}/skills/${skillId}`,
  )
  return response.data
}

export async function assignSkillToEmployee(employeeId, skillData) {
  const response = await axiosInstance.post(
    `/employees/${employeeId}/skills/`,
    skillData,
  )
  return response.data
}

export async function updateEmployeeSkill(employeeId, skillId, skillData) {
  const response = await axiosInstance.put(
    `/employees/${employeeId}/skills/${skillId}`,
    skillData,
  )
  return response.data
}

export async function removeEmployeeSkill(employeeId, skillId) {
  await axiosInstance.delete(`/employees/${employeeId}/skills/${skillId}`)
}
