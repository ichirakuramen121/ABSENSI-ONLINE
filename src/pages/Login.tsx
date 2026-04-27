import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { BookOpenCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { gasRequest } from '../lib/api';

export function Login() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginRole, setLoginRole] = useState<'student' | 'admin' | null>(null);

  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('GAS_URL') && !import.meta.env.VITE_GAS_URL);
  const [gasUrl, setGasUrl] = useState(localStorage.getItem('GAS_URL') || '');

  const handleSaveGas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gasUrl) {
      localStorage.setItem('GAS_URL', gasUrl);
      try {
        await gasRequest('setup');
        alert("Konfigurasi disimpan. Sheet terinisialisasi. Akun Admin: (admin / admin123). Akun Siswa: (siswa / siswa123)");
      } catch (err) {
        console.warn("Setup auto-init gagal, mungkin script belum diupdate", err);
      }
      setIsConfiguring(false);
      window.location.reload();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (loginRole) {
        await signIn(username, password, loginRole);
      } else {
        await signIn(username, password);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal login. Periksa username dan password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isConfiguring) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="mx-auto h-16 w-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg mb-6">
            <BookOpenCheck className="h-8 w-8 text-white" />
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
            Setup Koneksi
          </h2>
          <p className="mt-2 text-center text-sm text-slate-500 px-4 mb-2">
            Aplikasi perlu dihubungkan ke Google Sheet melalui URL Google Apps Script. 
            Ikuti langkah di bawah ini untuk membuat URL tersebut.
          </p>

          <div className="bg-blue-50 text-blue-700 text-xs px-4 py-3 rounded-lg border border-blue-200 mb-6 text-center">
            Aplikasi akan otomatis membuatkan tabel Data Siswa (Users) dan Kehadiran (Attendance) beserta contoh akun saat koneksi berhasil.
            <br className="my-1"/>
            <b>Guru:</b> admin / admin123  &nbsp;|&nbsp; <b>Siswa:</b> siswa / siswa123
          </div>

          <div className="text-left text-slate-600 text-xs px-6 py-4 bg-white rounded-2xl shadow-sm border border-slate-100 mb-6">
            <ol className="list-decimal ml-4 space-y-1">
              <li>Buka Google Sheet baru.</li>
              <li>Klik menu <strong>Extensions {'>'} Apps Script</strong>.</li>
              <li>Ganti kode sebelumnya dan paste kode Apps Script di bawah ini.</li>
              <li>Klik <strong>Deploy {'>'} New deployment</strong>. <br/><span className="text-red-500">(Wajib New Deployment, jangan yang lama)</span></li>
              <li>Tipe: Web App. Execute as "Me", Who has access: "Anyone".</li>
              <li>Copy "Web app URL" dan paste ke kotak di bawah.</li>
            </ol>
            <div className="mt-4">
              <details className="cursor-pointer">
                <summary className="font-semibold text-blue-600">tampilkan kode script (copy ini)</summary>
                <div className="bg-slate-900 text-slate-50 p-3 rounded-xl mt-2 overflow-x-auto text-[10px] sm:text-xs font-mono whitespace-pre">
{`function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet();
  var action = e.parameter.action;
  
  if (action === "setup") {
    var usersSheet = sheet.getSheetByName("Users");
    if (!usersSheet) {
      usersSheet = sheet.insertSheet("Users");
      usersSheet.appendRow(["Username", "Name", "Role", "Password"]);
      usersSheet.appendRow(["admin", "Administrator", "admin", "admin123"]); 
      usersSheet.appendRow(["siswa", "Siswa Contoh", "student", "siswa123"]); 
    }
    
    var attSheet = sheet.getSheetByName("Attendance");
    if (!attSheet) {
      attSheet = sheet.insertSheet("Attendance");
      attSheet.appendRow(["Username", "Name", "Date", "Timestamp", "Status"]);
    }
    
    return ContentService.createTextOutput(JSON.stringify({success: true})).setMimeType(ContentService.MimeType.JSON);
  }

  if (action === "login") {
    var data = JSON.parse(e.parameter.data);
    var usersSheet = sheet.getSheetByName("Users");
    var rows = usersSheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
       if (rows[i][0] == data.username && rows[i][3] == data.password) {
         return ContentService.createTextOutput(JSON.stringify({
           success: true,
           user: {
             username: rows[i][0],
             name: rows[i][1],
             role: rows[i][2] || 'student'
           }
         })).setMimeType(ContentService.MimeType.JSON);
       }
    }
    return ContentService.createTextOutput(JSON.stringify({success: false, error: "Username atau password salah"})).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === "addAttendance") {
    var data = JSON.parse(e.parameter.data);
    var attSheet = sheet.getSheetByName("Attendance");
    attSheet.appendRow([data.username, data.name, data.date, data.timestamp, data.status]);
    return ContentService.createTextOutput(JSON.stringify({success: true})).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === "getAttendance") {
    var attSheet = sheet.getSheetByName("Attendance");
    var rows = attSheet.getDataRange().getValues();
    var records = [];
    for (var i = 1; i < rows.length; i++) {
      records.push({
        id: i.toString(),
        username: rows[i][0],
        name: rows[i][1],
        date: rows[i][2],
        timestamp: rows[i][3],
        status: rows[i][4]
      });
    }
    return ContentService.createTextOutput(JSON.stringify(records)).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput(JSON.stringify({error: "Invalid action"})).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  return doGet(e);
}
`}
                </div>
              </details>
            </div>
          </div>
        </div>
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-8 shadow-sm border border-slate-100 sm:rounded-2xl">
            <form className="space-y-6" onSubmit={handleSaveGas}>
               <div>
                <label className="block text-sm font-medium text-slate-700">Web App URL (Apps Script)</label>
                <div className="mt-1">
                  <input
                    type="url"
                    required
                    value={gasUrl}
                    onChange={(e) => setGasUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="appearance-none block w-full px-3 py-2 border border-slate-300 rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="w-1/3" onClick={() => setIsConfiguring(false)}>
                  Kembali
                </Button>
                <Button type="submit" className="w-2/3">
                  Simpan
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <BookOpenCheck className="h-12 w-12 text-blue-600" />
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-800 tracking-tight">
          Sistem Absensi Siswa
        </h2>
        <p className="mt-2 text-center text-sm text-slate-500">
          Masuk menggunakan username dan password Anda.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-8 shadow-sm border border-slate-100 sm:rounded-2xl">
          {!loginRole ? (
            <div className="space-y-4">
              <p className="text-center text-sm text-slate-600 mb-6 font-medium">Pilih tipe akun Anda:</p>
              <button
                type="button"
                onClick={() => setLoginRole('student')}
                className="w-full flex items-center justify-center py-4 px-4 border shadow-sm text-base font-medium rounded-xl text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-200 transition-colors"
              >
                Login sebagai Siswa
              </button>
              <button
                type="button"
                onClick={() => setLoginRole('admin')}
                className="w-full flex items-center justify-center py-4 px-4 border shadow-sm text-base font-medium rounded-xl text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 transition-colors"
              >
                Login sebagai Guru / Admin
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-center mb-6">
                <button 
                  type="button"
                  onClick={() => {
                    setLoginRole(null);
                    setError('');
                  }}
                  className="text-sm text-slate-500 hover:text-slate-800 flex items-center"
                >
                  &larr; Kembali
                </button>
                <div className="flex-1 text-center font-semibold text-slate-800 pr-5">
                  Login {loginRole === 'admin' ? 'Guru' : 'Siswa'}
                </div>
              </div>
              <form className="space-y-6" onSubmit={handleSubmit}>
                {error && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-100">
                    {error}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-slate-700">Username / NIS</label>
                  <div className="mt-1">
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="appearance-none block w-full px-3 py-2 border border-slate-300 rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">Password</label>
                  <div className="mt-1">
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="appearance-none block w-full px-3 py-2 border border-slate-300 rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <Button type="submit" className="w-full" isLoading={isSubmitting}>
                    {isSubmitting ? 'Menghubungkan ke Google Sheet...' : 'Masuk'}
                  </Button>
                </div>
              </form>
              
              {isSubmitting && (
                <div className="mt-4 text-center">
                  <p className="text-xs text-blue-600 animate-pulse">
                    Proses sinkronisasi dengan Google Sheet bisa memakan waktu 3-5 detik. Mohon tunggu...
                  </p>
                </div>
              )}
            </>
          )}
          
          <div className="mt-6 text-center">
            <button 
              type="button" 
              onClick={() => setIsConfiguring(true)}
              className="text-xs text-slate-500 hover:text-blue-600 transition-colors"
            >
              Ubah Koneksi Server (GAS)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
