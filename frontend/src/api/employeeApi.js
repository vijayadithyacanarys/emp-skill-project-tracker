import axiosInstance from './axiosInstance'

async function getList(endpoint) {
  const response = await axiosInstance.get(endpoint)
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getEmployees() {
  return getList('/employees/')
}

export async function getEmployeeById(employeeId) {
  const response = await axiosInstance.get(`/employees/${employeeId}`)
  return response.data
}

export async function getRoles() {
  return getList('/roles/')
}

export async function getEmployeeRoles(employeeId) {
  return getList(`/employees/${employeeId}/roles`)
}

export async function getEmployeeSkills(employeeId) {
  return getList(`/employees/${employeeId}/skills/`)
}

export async function getEmployeeAllocations(employeeId) {
  return getList(`/allocations/employees/${employeeId}`)
}

export async function createEmployee(employeeData) {
  const response = await axiosInstance.post('/employees/', employeeData)
  const { employee_id, name, email, role_ids, experience_years, status } =
    response.data
  return { employee_id, name, email, role_ids, experience_years, status }
}

export async function updateEmployee(employeeId, employeeData) {
  const response = await axiosInstance.patch(
    `/employees/${employeeId}`,
    employeeData,
  )
  return response.data
}

export async function deactivateEmployee(employeeId) {
  return updateEmployee(employeeId, { status: 'inactive' })
}

export async function uploadEmployees(file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await axiosInstance.post(
    '/employees/upload-employees',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  )

  const { message, total_inserted } = response.data
  if (typeof message !== 'string' || !Number.isInteger(total_inserted)) {
    throw new Error('Unexpected employee import response.')
  }
  return { message, total_inserted }
}
