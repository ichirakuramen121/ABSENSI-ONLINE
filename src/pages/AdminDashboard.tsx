import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { format, subDays, startOfWeek, endOfWeek, parseISO, isWithinInterval } from 'date-fns';
import { id } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Button } from '../components/ui/Button';
import { getGasUrl, gasRequest } from '../lib/api';

interface AttendanceRecord {
  id: string;
  studentId: string; // Username
  studentName: string;
  date: string;
  status: string;
  timestamp: any;
}

export function AdminDashboard() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewState, setViewState] = useState<'daily' | 'weekly'>('daily');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  
  const [gasUrl, setLocalGasUrl] = useState(getGasUrl());
  const [editingConfig, setEditingConfig] = useState(!getGasUrl());

  const handleSaveSpid = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const url = formData.get('spid') as string;
    if (url) {
      localStorage.setItem('GAS_URL', url);
      setLocalGasUrl(url);
      
      try {
        await gasRequest('setup');
        alert("Konfigurasi disimpan. Sheet terinisialisasi. Akun Admin: (admin / admin123). Akun Siswa: (siswa / siswa123)");
      } catch (err) {
        console.warn("Init gagal", err);
      }
      
      setEditingConfig(false);
      window.location.reload();
    }
  };

  useEffect(() => {
    if (!gasUrl || editingConfig) {
      setLoading(false);
      return;
    }
    
    async function fetchRecords() {
      setLoading(true);
      try {
        let fetched: AttendanceRecord[] = await gasRequest('getAttendance');
        
        if (viewState === 'daily') {
          fetched = fetched.filter(r => r.date === selectedDate);
        } else {
          // Weekly view
          const start = startOfWeek(new Date(), { weekStartsOn: 1 });
          const end = endOfWeek(new Date(), { weekStartsOn: 1 });
          fetched = fetched.filter(r => {
             const d = parseISO(r.date);
             return isWithinInterval(d, { start, end });
          });
        }
        
        // Sort descending by date
        fetched.sort((a,b) => b.date.localeCompare(a.date));
        setRecords(fetched);
        
      } catch (error) {
        console.error("Error fetching admin attendance", error);
        alert("Gagal membaca Google Sheet. Pastikan URL Apps Script benar.");
      } finally {
        setLoading(false);
      }
    }
    fetchRecords();
  }, [viewState, selectedDate, editingConfig, gasUrl]);

  // Aggregate for chart
  const weeklyData = records.reduce((acc: any, r) => {
    if (!acc[r.date]) {
      acc[r.date] = { date: r.date, present: 0, late: 0, absent: 0, excused: 0 };
    }
    acc[r.date][r.status] += 1;
    return acc;
  }, {});
  
  const chartData = Object.values(weeklyData).sort((a: any, b: any) => a.date.localeCompare(b.date));

  if (editingConfig) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4 sm:px-6">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 mb-8">
          <h2 className="text-xl font-bold text-slate-800 mb-4">Pengaturan Google Apps Script</h2>
          <div className="text-slate-600 mb-6 text-sm space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
            <p>
              Karena limit Google Cloud, sistem ini menggunakan <strong>Google Apps Script</strong> yang berjalan di akun Anda untuk membaca/menulis ke Google Sheet.
            </p>
            <ol className="list-decimal ml-5 space-y-1">
              <li>Buka Google Sheet yang akan digunakan.</li>
              <li>Pastikan tab bernama "Users" ada dengan Kolom A: Username, B: Name, C: Role, D: Password.</li>
              <li>Pastikan tab bernama "Attendance" ada.</li>
              <li>Di menu Sheet, klik <strong>Extensions {'>'} Apps Script</strong>.</li>
              <li>Paste kode Apps Script yang disediakan, lalu klik <strong>Deploy {'>'} New deployment</strong>. <span className="text-red-500">(Wajib buat New Deployment jika sudah pernah deploy)</span></li>
              <li>Pilih tipe Web App. Execute as "Me", Who has access: "Anyone".</li>
              <li>Copy "Web app URL" dan paste ke bawah ini.</li>
            </ol>
            <div className="mt-4">
              <details className="cursor-pointer">
                <summary className="font-semibold text-blue-600">tampilkan kode script (copy ini)</summary>
                <div className="bg-slate-900 text-slate-50 p-3 rounded-xl mt-2 overflow-x-auto text-xs font-mono whitespace-pre">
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
          <form onSubmit={handleSaveSpid} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Web App URL</label>
              <input 
                name="spid" 
                defaultValue={gasUrl || ''} 
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full border-slate-200 rounded-xl shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm px-4 py-2.5 border"
                required
              />
            </div>
            <div className="flex justify-end mt-2">
              {gasUrl && (
                <Button type="button" variant="ghost" className="mr-2" onClick={() => setEditingConfig(false)}>Batal</Button>
              )}
              <Button type="submit">Simpan Konfigurasi</Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-slate-800">Dashboard Admin</h1>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => setEditingConfig(true)}>
            Pengaturan Sheet
          </Button>
          <div className="flex space-x-2 bg-slate-100 p-1.5 rounded-2xl">
          <button
            onClick={() => setViewState('daily')}
            className={`px-5 py-2 rounded-xl text-sm font-medium ${
              viewState === 'daily' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Harian
          </button>
          <button
            onClick={() => setViewState('weekly')}
            className={`px-5 py-2 rounded-xl text-sm font-medium ${
              viewState === 'weekly' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Mingguan
          </button>
          </div>
        </div>
      </div>

      {viewState === 'daily' && (
        <div className="mb-6 flex items-center space-x-4">
          <label className="text-sm font-medium text-slate-500 uppercase tracking-widest">Pilih Tanggal:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="border-slate-200 rounded-xl shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm px-4 py-2.5 border"
          />
        </div>
      )}

      {viewState === 'weekly' && chartData.length > 0 && (
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-8 h-80">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Grafik Kehadiran Minggu Ini</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(val) => format(parseISO(val), 'dd MMM')} />
              <YAxis />
              <Tooltip labelFormatter={(label) => format(parseISO(label as string), 'EEEE, d MMMM', { locale: id })} />
              <Bar dataKey="present" name="Hadir" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="late" name="Terlambat" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="excused" name="Izin" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="absent" name="Alpa" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="bg-white shadow-sm rounded-3xl border border-slate-100 overflow-hidden">
        <div className="px-8 py-5 border-b border-slate-100">
          <h3 className="text-lg leading-6 font-bold text-slate-800">
            {viewState === 'daily' ? 'Data Rekam Kehadiran' : 'Data Rekam Mingguan'}
          </h3>
        </div>
        
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            Belum ada data absensi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-8 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Nama Siswa
                  </th>
                  <th scope="col" className="px-8 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Tanggal
                  </th>
                  <th scope="col" className="px-8 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-50">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-8 py-4 whitespace-nowrap text-sm font-medium text-slate-800">
                      {record.studentName}
                    </td>
                    <td className="px-8 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                      {format(parseISO(record.date), 'dd MMM yyyy')}
                    </td>
                    <td className="px-8 py-4 whitespace-nowrap">
                      <span className={`px-4 py-1.5 inline-flex text-xs font-bold rounded-full ${
                        record.status === 'present' ? 'bg-green-100 text-green-700' :
                        record.status === 'late' ? 'bg-amber-100 text-amber-700' :
                        record.status === 'excused' ? 'bg-blue-100 text-blue-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {record.status === 'present' ? 'HADIR' : 
                         record.status === 'late' ? 'TERLAMBAT' : 
                         record.status === 'excused' ? 'IZIN' : 'ALPHA'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
