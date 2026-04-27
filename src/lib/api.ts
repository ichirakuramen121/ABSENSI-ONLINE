import { AppUser } from "../context/AuthContext";

export const getGasUrl = () => {
  return localStorage.getItem('GAS_URL') || import.meta.env.VITE_GAS_URL || '';
};

export const gasRequest = async (action: string, payload: any = null) => {
  const url = getGasUrl();
  if (!url) {
    throw new Error('URL Google Apps Script belum dikonfigurasi.');
  }

  const endpoint = new URL(url);
  endpoint.searchParams.append('action', action);

  if (payload) {
    endpoint.searchParams.append('data', JSON.stringify(payload));
  }

  const init: RequestInit = {
    method: 'GET',
    redirect: 'follow',
  };

  const response = await fetch(endpoint.toString(), init);
  if (!response.ok) {
    throw new Error('Terjadi kesalahan jaringan rute GAS.');
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error);
  }

  return data;
};
