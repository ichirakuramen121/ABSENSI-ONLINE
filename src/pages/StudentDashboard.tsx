import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { Button } from '../components/ui/Button';
import { CheckCircle2, Clock } from 'lucide-react';
import { gasRequest } from '../lib/api';

export function StudentDashboard() {
  const { user } = useAuth();
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  
  const todayDate = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (!user) return;
    async function checkAttendance() {
      try {
        const records = await gasRequest('getAttendance');
        const alreadyCheckedIn = records.some((r: any) => 
          r.username === user?.username && r.date === todayDate
        );
        if (alreadyCheckedIn) {
          setHasCheckedIn(true);
        }
      } catch (error) {
        console.error("Failed to check attendance from backend", error);
      } finally {
        setLoading(false);
      }
    }
    checkAttendance();
  }, [user, todayDate]);

  const handleCheckIn = async () => {
    if (!user) return;
    setCheckingIn(true);
    try {
      const timeStamp = new Date().toISOString();
      const status = 'present';
      
      const res = await gasRequest('addAttendance', {
        username: user.username,
        name: user.name,
        date: todayDate,
        timestamp: timeStamp,
        status
      });

      if (!res.success) throw new Error("Failed");
      
      setHasCheckedIn(true);
    } catch (error) {
      console.error("Failed to append", error);
      alert("Gagal melakukan absen.");
    } finally {
      setCheckingIn(false);
    }
  };

  // Render skeleton or main UI immediately
  return (
    <div className="max-w-3xl mx-auto py-10 px-4 sm:px-6">
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8">
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Halo, {user?.name}</h2>
          <p className="text-slate-500 mb-8">
            Catat kehadiran Anda hari ini: {format(new Date(), 'EEEE, d MMMM yyyy', { locale: id })}
          </p>
          
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
              <p className="text-slate-500">Mengkoneksikan ke Google Sheet...</p>
            </div>
          ) : hasCheckedIn ? (
            <div className="flex flex-col items-center justify-center py-10 bg-green-50 rounded-2xl border border-green-100">
              <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
              <h3 className="text-xl font-bold text-green-800">Sudah Absen</h3>
              <p className="text-green-600 mt-2 text-center">
                Terima kasih, kehadiran Anda hari ini telah tercatat.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
              <Clock className="h-16 w-16 text-slate-300 mb-4" />
              <h3 className="text-xl font-medium text-slate-800 mb-6">Belum Absen Hari Ini</h3>
              <Button 
                size="lg" 
                onClick={handleCheckIn} 
                isLoading={checkingIn}
              >
                Absen Sekarang
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
