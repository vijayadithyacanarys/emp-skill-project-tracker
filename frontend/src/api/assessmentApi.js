import axiosInstance from './axiosInstance'

async function getList(endpoint, params) {
  const response = await axiosInstance.get(endpoint, { params })
  if (!Array.isArray(response.data)) {
    throw new Error(`Unexpected response from ${endpoint}.`)
  }
  return response.data
}

export async function getAssignments(params = undefined) {
  return getList('/assignments/', params)
}

export async function getActiveAssignments() {
  return getList('/assignments/active')
}

export async function getAssignmentById(assignmentId) {
  const response = await axiosInstance.get(`/assignments/${assignmentId}`)
  return response.data
}

export async function createAssignment(assignmentData) {
  const response = await axiosInstance.post('/assignments/', assignmentData)
  return response.data
}

export async function updateAssignment(assignmentId, assignmentData) {
  const response = await axiosInstance.patch(
    `/assignments/${assignmentId}`,
    assignmentData,
  )
  return response.data
}

export async function activateAssignment(assignmentId) {
  const response = await axiosInstance.post(
    `/assignments/${assignmentId}/activate`,
  )
  return response.data
}

export async function deactivateAssignment(assignmentId) {
  const response = await axiosInstance.post(
    `/assignments/${assignmentId}/deactivate`,
  )
  return response.data
}

export async function getAssignmentQuestions(assignmentId) {
  return getList(`/assignments/${assignmentId}/questions`)
}

export async function addAssignmentQuestion(assignmentId, questionData) {
  const response = await axiosInstance.post(
    `/assignments/${assignmentId}/questions`,
    questionData,
  )
  return response.data
}

export async function updateAssignmentQuestion(
  assignmentId,
  questionId,
  questionData,
) {
  const response = await axiosInstance.patch(
    `/assignments/${assignmentId}/questions/${questionId}`,
    questionData,
  )
  return response.data
}

export async function deleteAssignmentQuestion(assignmentId, questionId) {
  await axiosInstance.delete(
    `/assignments/${assignmentId}/questions/${questionId}`,
  )
}

export async function updateQuestionChoice(
  assignmentId,
  questionId,
  choiceId,
  choiceData,
) {
  const response = await axiosInstance.patch(
    `/assignments/${assignmentId}/questions/${questionId}/choices/${choiceId}`,
    choiceData,
  )
  return response.data
}

export async function getAssignmentAllocations(params = undefined) {
  return getList('/assignments/allocations', params)
}

export async function getAssignmentAllocationDetail(employeeAssignmentId) {
  const response = await axiosInstance.get(
    `/assignments/allocations/${employeeAssignmentId}`,
  )
  return response.data
}

export async function allocateAssignment(allocationData) {
  const response = await axiosInstance.post(
    '/assignments/allocations',
    allocationData,
  )
  return response.data
}

export async function getAssignmentResults(params = undefined) {
  return getList('/assignments/results', params)
}

export async function getAssignmentResultSummaries(params = undefined) {
  return getList('/assignments/results/summary', params)
}

export async function getManagerAssignmentReports(params = undefined) {
  return getList('/assignments/reports', params)
}

export async function getManagerAssignmentSummaries(params = undefined) {
  return getList('/assignments/reports/summary', params)
}

export async function getMyAssignments() {
  return getList('/assignments/my')
}

export async function getMyAssignmentDetail(employeeAssignmentId) {
  const response = await axiosInstance.get(
    `/assignments/my/${employeeAssignmentId}`,
  )
  return response.data
}

export async function getMyAssignmentQuestions(employeeAssignmentId) {
  return getList(`/assignments/my/${employeeAssignmentId}/questions`)
}

export async function submitMyAssignment(employeeAssignmentId, answers) {
  const response = await axiosInstance.post(
    `/assignments/my/${employeeAssignmentId}/submit`,
    { answers },
  )
  return response.data
}

export async function getMyAssignmentResult(employeeAssignmentId) {
  const response = await axiosInstance.get(
    `/assignments/my/${employeeAssignmentId}/result`,
  )
  return response.data
}
