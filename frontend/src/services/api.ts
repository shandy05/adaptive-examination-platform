
import axios from 'axios'
import authStorage from '../utils/authStorage'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 15000,
})

api.interceptors.request.use(
    (config) => {
        const token = authStorage.getToken()

        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }

        return config
    },
    (error) => Promise.reject(error),
)

export default api
