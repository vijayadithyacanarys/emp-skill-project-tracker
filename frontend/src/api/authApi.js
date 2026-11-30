import axiosInstance from './axiosInstance'

export async function loginRequest({ email, password }) {
  const response = await axiosInstance.post('/auth/login', {
    email,
    password,
  })
  return response.data
}

export async function changePasswordRequest({ currentPassword, newPassword }) {
  const response = await axiosInstance.post('/auth/reset-password', {
    current_password: currentPassword,
    new_password: newPassword,
  })
  return response.data
}
