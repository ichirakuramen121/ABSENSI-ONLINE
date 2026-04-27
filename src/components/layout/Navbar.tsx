import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { LogOut, BookOpenCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export function Navbar() {
  const { user, logOut } = useAuth();
  const location = useLocation();

  return (
    <nav className="bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <BookOpenCheck className="h-8 w-8 text-blue-600" />
            <span className="ml-2 text-xl font-bold text-slate-800 hidden sm:block">
              AbsensiSiswa
            </span>
            {user && (
              <div className="ml-6 flex items-center space-x-4">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize sm:hidden">
                  {user.role}
                </span>
                
                {user.role === 'admin' && (
                  <>
                    <Link 
                      to="/admin" 
                      className={`text-sm font-medium px-4 py-2 rounded-xl ${location.pathname === '/admin' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                    >
                      Admin
                    </Link>
                    <Link 
                      to="/dashboard" 
                      className={`text-sm font-medium px-4 py-2 rounded-xl ${location.pathname === '/dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                    >
                      Absenku
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-4">
            {user && (
              <>
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-sm font-medium text-slate-800">{user.name}</span>
                  <span className="text-xs text-slate-500">{user.email}</span>
                </div>
                <img 
                  className="h-8 w-8 rounded-full border border-slate-200"
                  src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`} 
                  alt={user.name} 
                />
                <Button variant="ghost" size="sm" onClick={logOut} title="Keluar">
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
