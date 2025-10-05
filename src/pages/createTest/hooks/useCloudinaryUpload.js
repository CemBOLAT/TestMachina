import { useCallback } from 'react';

export function useCloudinaryUpload() {
  const upload = useCallback((file, onProgress) => {
    const cloud = process.env.REACT_APP_CLOUDINARY_CLOUD_NAME;
    const preset = process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET;
    if (!cloud || !preset) {
      return Promise.reject(new Error('Cloudinary yapılandırması eksik'));
    }
    return new Promise((resolve, reject) => {
      const url = `https://api.cloudinary.com/v1_1/${cloud}/upload`;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('upload_preset', preset);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
            const json = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300 && json.secure_url) {
              resolve(json.secure_url);
            } else {
              reject(new Error(json.error?.message || 'Yükleme başarısız'));
            }
        } catch (e) {
          reject(new Error('Yanıt parse edilemedi'));
        }
      };
      xhr.onerror = () => reject(new Error('Ağ hatası'));
      xhr.send(fd);
    });
  }, []);

  return { upload };
}
