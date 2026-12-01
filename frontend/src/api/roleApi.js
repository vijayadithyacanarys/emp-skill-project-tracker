import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getRoles() {
  return getList('/roles/')
}

export async function getRoleById(roleId) {
  const response = await axiosInstance.get(`/roles/${roleId}`)
  return response.data
}

export async function createRole(roleData) {
  const response = await axiosInstance.post('/roles/', roleData)
  return response.data
}

export async function updateRole(roleId, roleData) {
  const response = await axiosInstance.put(`/roles/${roleId}`, roleData)
  return response.data
}

export async function deleteRole(roleId) {
  await axiosInstance.delete(`/roles/${roleId}`)
}

export async function getEmployeeRoles(employeeId) {
  return getList(`/employees/${employeeId}/roles`)
}

export async function assignEmployeeRole(employeeId, roleId) {
  const response = await axiosInstance.post(`/employees/${employeeId}/roles`, {
    role_id: Number(roleId),
  })
  return response.data
}

export async function removeEmployeeRole(employeeId, roleId) {
  await axiosInstance.delete(`/employees/${employeeId}/roles/${roleId}`)
}
