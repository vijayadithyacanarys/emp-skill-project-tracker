import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getDashboardEmployees() {
  return getList('/employees/')
}

export async function getDashboardRoles() {
  return getList('/roles/')
}

export async function getDashboardSkills() {
  return getList('/skills/')
}

export async function getDashboardProjects() {
  return getList('/projects/')
}

export async function getDashboardAllocations() {
  return getList('/allocations')
}
