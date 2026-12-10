
import axios from 'axios'

const api = axios.create({
  baseURL: 'https://localhost:7023/api',
  headers: {
    Accept: 'application/json',
  },
  timeout: 15000,
})

// Automatically attach JWT token to every API request
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('authToken')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

export default api
