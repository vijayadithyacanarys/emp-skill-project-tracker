import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getAllocations() {
  return getList('/allocations')
}

export async function getAllocationById(allocationId) {
  const response = await axiosInstance.get(`/allocations/${allocationId}`)
  return response.data
}

export async function getEmployeeAllocations(employeeId) {
  return getList(`/allocations/employees/${employeeId}`)
}

export async function getProjectAllocations(projectId) {
  return getList(`/allocations/projects/${projectId}`)
}

export async function createAllocation(allocationData) {
  const response = await axiosInstance.post('/allocations', allocationData)
  return response.data
}

export async function updateAllocation(allocationId, allocationData) {
  const response = await axiosInstance.patch(
    `/allocations/${allocationId}`,
    allocationData,
  )
  return response.data
}

export async function updateAllocationStatus(allocationId, status) {
  const response = await axiosInstance.patch(
    `/allocations/${allocationId}/status`,
    { status },
  )
  return response.data
}

export async function completeAllocation(allocationId) {
  const response = await axiosInstance.patch(
    `/allocations/${allocationId}/complete`,
  )
  return response.data
}

export async function cancelAllocation(allocationId) {
  const response = await axiosInstance.delete(`/allocations/${allocationId}`)
  return response.data
}
