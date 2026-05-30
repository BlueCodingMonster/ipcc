import axios from 'axios';
import { message } from 'antd';

const request = axios.create({
  baseURL: (import.meta as any).env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
request.interceptors.response.use(
  (response) => {
    const res = response.data;
    // 对应后端 ResponseInterceptor 包装格式 { code: 0, message: 'success', data: ... }
    if (res && res.code !== undefined) {
      if (res.code === 0) {
        return res.data;
      }
      message.error(res.message || '请求失败');
      return Promise.reject(new Error(res.message || '请求失败'));
    }
    return res;
  },
  (error) => {
    const res = error.response;
    if (res) {
      if (res.status === 401) {
        const isLoginRequest = error.config?.url?.endsWith('/auth/login') || error.config?.url?.endsWith('/login');
        if (isLoginRequest) {
          message.error(res.data?.message || '用户名或密码错误，请重新输入');
        } else {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          message.error('登录已过期，请重新登录');
          // 跳转到登录页面，但在 react router 之外，只能用 location
          if (!window.location.pathname.endsWith('/login')) {
            window.location.href = '/login';
          }
        }
      } else {
        const errorMsg = res.data?.message || '请求失败，请稍后重试';
        message.error(errorMsg);
      }
    } else {
      message.error('网络连接异常');
    }
    return Promise.reject(error);
  }
);

export default request;

// 文件下载（返回 blob，不经过 JSON 响应拦截器）
export async function downloadFile(url: string, filename?: string): Promise<void> {
  const token = localStorage.getItem('token');
  const baseURL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3000/api';

  const response = await axios.get(url, {
    baseURL,
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const blob = new Blob([response.data]);
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;

  // 尝试从 Content-Disposition 解析文件名
  const disposition = response.headers['content-disposition'];
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?([^;\s]+)/i);
    if (match) {
      filename = decodeURIComponent(match[1]);
    }
  }

  link.download = filename || 'download.xlsx';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(downloadUrl);
}

// 文件上传（返回标准 JSON 结果）
export async function uploadFile<T = any>(
  url: string,
  formData: FormData,
): Promise<T> {
  const token = localStorage.getItem('token');
  const baseURL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3000/api';

  const response = await axios.post(url, formData, {
    baseURL,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const res = response.data;
  if (res && res.code !== undefined) {
    if (res.code === 0) {
      return res.data as T;
    }
    throw new Error(res.message || '上传失败');
  }
  return res;
}

