'use client';

import React, { useState, useEffect } from 'react';
import DashboardAdminLayout from '@/components/dashboard/DashboardAdminLayout';
import { supabase } from '@/lib/supabase';
import { 
  Users, GraduationCap, CalendarDays, 
  Search, Save, Loader2, ArrowRight, CheckSquare, Square, Filter
} from 'lucide-react';

export default function KenaikanTingkatanPage() {
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  // Data Induk dari Supabase
  const [students, setStudents] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);

  // States Carian & Pilihan Pelajar
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [filterKelas, setFilterKelas] = useState<string>('semua'); // State baharu untuk Filter Kelas

  // States Tetapan Baharu (Destinasi)
  const [targetSession, setTargetSession] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [targetTeacher, setTargetTeacher] = useState('');

  // Status Notifikasi
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchDataLatar();
  }, []);

  const fetchDataLatar = async () => {
    setIsLoading(true);
    try {
      // 1. Tarik Senarai Pelajar
      const { data: dataPelajar, error: errPelajar } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'Pelajar');
        
      if (errPelajar) throw new Error(`Ralat Pelajar: ${errPelajar.message}`);
      
      if (dataPelajar) {
        const sortedPelajar = dataPelajar.sort((a, b) => {
          const nameA = a.full_name || a.name || '';
          const nameB = b.full_name || b.name || '';
          return nameA.localeCompare(nameB);
        });

        setStudents(sortedPelajar.map(p => ({
          id: p.id,
          name: p.full_name || p.name || 'Tiada Nama',
          ic: p.ic_number || p.ic || '-',
          class_id: p.class_id || null // Diperlukan untuk logik penapisan
        })));
      }

      // 2. Penyegerakan Sesi Pintar (Sync antara 'settings' dan 'academic_sessions')
      const { data: dataSettings } = await supabase.from('settings').select('available_sessions').limit(1).single();
      const { data: dbSessions } = await supabase.from('academic_sessions').select('*');
      
      let currentDbSessions = dbSessions || [];
      const finalSessionsList: any[] = [];

      // Semak jika ada sesi baharu di 'settings' yang belum wujud di 'academic_sessions'
      if (dataSettings && Array.isArray(dataSettings.available_sessions)) {
        for (const sName of dataSettings.available_sessions) {
          const exists = currentDbSessions.find((dbS: any) => dbS.name === sName);
          if (exists) {
            finalSessionsList.push(exists);
          } else {
            // Sesi baharu ditemui! Masukkan UUID baharu ke dalam pangkalan data
            const { data: newSesi } = await supabase.from('academic_sessions')
              .insert([{ name: sName, is_active: false, status: 'inactive' }]) // defaultkan inactive sehingga diubah di Tetapan
              .select().single();
            if (newSesi) {
              currentDbSessions.push(newSesi);
              finalSessionsList.push(newSesi);
            }
          }
        }
      } else {
        finalSessionsList.push(...currentDbSessions);
      }

      // Susun sesi menurun supaya sesi terkini berada di atas (dropdown)
      setSessions(finalSessionsList.map(s => ({ id: s.id, name: s.name })).sort((a,b) => b.name.localeCompare(a.name)));

      // 3. Tarik Senarai Kelas
      const { data: dataKelas, error: errKelas } = await supabase
        .from('classes')
        .select('*');
        
      if (errKelas) throw new Error(`Ralat Kelas: ${errKelas.message}`);
      if (dataKelas) {
        setClasses(dataKelas.map(c => ({
          id: c.id,
          name: c.name || c.nama_kelas || `Kelas ${c.id.substring(0,4)}`
        })));
      }

      // 4. Tarik Senarai Guru
      const { data: dataGuru, error: errGuru } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'Guru');
        
      if (errGuru) throw new Error(`Ralat Guru: ${errGuru.message}`);
      if (dataGuru) {
        const sortedGuru = dataGuru.sort((a, b) => {
          const nameA = a.full_name || a.name || '';
          const nameB = b.full_name || b.name || '';
          return nameA.localeCompare(nameB);
        });
        
        setTeachers(sortedGuru.map(g => ({
          id: g.id,
          name: g.full_name || g.name || 'Tiada Nama'
        })));
      }

    } catch (error: any) {
      console.log('Butiran Ralat Pangkalan Data:', error);
      setNotification({ type: 'error', message: error.message || 'Gagal menarik data. Sila semak pangkalan data Supabase anda.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectAll = (filteredList: any[]) => {
    if (selectedStudents.length === filteredList.length) {
      setSelectedStudents([]); 
    } else {
      setSelectedStudents(filteredList.map(s => s.id));
    }
  };

  const handleSelectStudent = (id: string) => {
    if (selectedStudents.includes(id)) {
      setSelectedStudents(selectedStudents.filter(studentId => studentId !== id));
    } else {
      setSelectedStudents([...selectedStudents, id]);
    }
  };

  const handlePromoteStudents = async () => {
    if (selectedStudents.length === 0) {
      setNotification({ type: 'error', message: 'Sila pilih sekurang-kurangnya seorang pelajar.' });
      return;
    }
    if (!targetSession || !targetClass || !targetTeacher) {
      setNotification({ type: 'error', message: 'Sila lengkapkan pilihan Sesi, Kelas, dan Guru Pembimbing.' });
      return;
    }

    setIsProcessing(true);
    setNotification(null);

    try {
      // 1. Daftar pelajar ke dalam sesi baharu
      const enrollmentsData = selectedStudents.map(studentId => ({
        session_id: targetSession,
        student_id: studentId,
        class_id: targetClass,
        teacher_id: targetTeacher,
        status: 'Aktif'
      }));

      const { error: errEnroll } = await supabase
        .from('class_enrollments')
        .insert(enrollmentsData);

      if (errEnroll) {
        if (errEnroll.code === '23505') {
          throw new Error('Beberapa pelajar yang dipilih telah pun didaftarkan ke dalam sesi ini sebelum ini.');
        }
        throw new Error(errEnroll.message);
      }

      // 2. Kemas kini class_id dan guru_id (teacher_id) dalam profil utama pelajar 
      // supaya mereka hilang dari tapisan 'Pelajar Baharu' selepas ini.
      for (const studentId of selectedStudents) {
         await supabase
           .from('profiles')
           .update({
             class_id: targetClass,
             teacher_id: targetTeacher
           })
           .eq('id', studentId);
      }

      setNotification({ type: 'success', message: `Berjaya memindahkan ${selectedStudents.length} pelajar ke sesi dan kelas baharu!` });
      setSelectedStudents([]); 
      setTargetClass(''); 
      
      // Auto-refresh senarai supaya pelajar baharu yang dah assign hilang dari tab Pelajar Baharu
      await fetchDataLatar();

    } catch (error: any) {
      console.error('Ralat Kenaikan Tingkatan:', error);
      setNotification({ type: 'error', message: error.message || 'Berlaku ralat semasa menyimpan rekod.' });
    } finally {
      setIsProcessing(false);
      setTimeout(() => setNotification(null), 6000);
    }
  };

  // LOGIK PENAPISAN PELAJAR: CARIAN TEKS + FILTER KELAS / PELAJAR BAHARU
  const filteredStudents = students.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.ic.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesFilter = true;
    if (filterKelas === 'baharu') {
      // Jika pelajar belum ada kelas, atau ID kelas bernilai '-' atau 'undefined'
      matchesFilter = !s.class_id || s.class_id === '-' || s.class_id === 'undefined'; 
    } else if (filterKelas !== 'semua') {
      matchesFilter = s.class_id === filterKelas;
    }

    return matchesSearch && matchesFilter;
  });

  if (!mounted) return <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}></div>;

  if (isLoading) {
    return (
      <DashboardAdminLayout>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
          <Loader2 className="animate-spin" size={40} color="#0062ff" />
        </div>
      </DashboardAdminLayout>
    );
  }

  return (
    <DashboardAdminLayout>
      <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '3rem', fontFamily: 'sans-serif' }}>
        
        <div style={{ marginBottom: '1.5rem' }}>
          <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>Pengurusan Kenaikan Tingkatan</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>Pindahkan senarai pelajar ke kelas dan sesi akademik baharu secara pukal (Batch Promotion).</p>
        </div>

        {notification && (
          <div style={{ 
            padding: '1rem', marginBottom: '1.5rem', borderRadius: '12px', fontWeight: 600, fontSize: '0.9rem',
            background: notification.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: notification.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${notification.type === 'success' ? '#bbf7d0' : '#fecaca'}`
          }}>
            {notification.message}
          </div>
        )}

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          
          <div style={{ flex: '1 1 500px', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', height: '70vh' }}>
            <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: '16px 16px 0 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Users size={18} color="#0062ff"/> Pilih Pelajar
                </h2>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#0062ff', color: 'white', padding: '0.2rem 0.6rem', borderRadius: '20px' }}>
                  {selectedStudents.length} Dipilih
                </span>
              </div>
              
              {/* FILTER BAR BAHARU */}
              <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 2, minWidth: '200px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input 
                    type="text" 
                    placeholder="Cari nama atau IC..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '100%', padding: '0.6rem 1rem 0.6rem 2.2rem', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
                </div>
                
                <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
                  <Filter size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <select
                    value={filterKelas}
                    onChange={(e) => {
                      setFilterKelas(e.target.value);
                      setSelectedStudents([]); // Reset pilihan jika tukar filter
                    }}
                    style={{ width: '100%', padding: '0.6rem 1rem 0.6rem 2.2rem', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', fontSize: '0.85rem', cursor: 'pointer', background: filterKelas === 'baharu' ? '#f0fdf4' : '#fff', color: filterKelas === 'baharu' ? '#16a34a' : '#0f172a', fontWeight: filterKelas === 'baharu' ? 700 : 500, boxSizing: 'border-box' }}
                  >
                    <option value="semua">Semua Pelajar</option>
                    <option value="baharu">✨ Pelajar Baharu Mendaftar (Tiada Kelas)</option>
                    <optgroup label="Tapis Kelas Sesi Lepas">
                      {classes.map(cls => (
                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                <thead style={{ position: 'sticky', top: 0, background: '#ffffff', zIndex: 10, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <tr>
                    <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', width: '50px' }}>
                      <button onClick={() => handleSelectAll(filteredStudents)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
                        {selectedStudents.length === filteredStudents.length && filteredStudents.length > 0 ? (
                          <CheckSquare size={18} color="#0062ff" />
                        ) : (
                          <Square size={18} color="#94a3b8" />
                        )}
                      </button>
                    </th>
                    <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>Nama Pelajar</th>
                    <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>No. IC</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length > 0 ? (
                    filteredStudents.map((s) => (
                      <tr 
                        key={s.id} 
                        onClick={() => handleSelectStudent(s.id)}
                        style={{ cursor: 'pointer', transition: 'background 0.2s', background: selectedStudents.includes(s.id) ? '#eff6ff' : 'transparent' }}
                        onMouseOver={(e) => { if(!selectedStudents.includes(s.id)) e.currentTarget.style.background = '#f8fafc'; }}
                        onMouseOut={(e) => { if(!selectedStudents.includes(s.id)) e.currentTarget.style.background = 'transparent'; }}
                      >
                        <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9' }}>
                          {selectedStudents.includes(s.id) ? <CheckSquare size={18} color="#0062ff" /> : <Square size={18} color="#cbd5e1" />}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: selectedStudents.includes(s.id) ? 700 : 400, color: '#0f172a' }}>{s.name}</td>
                        <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', color: '#64748b' }}>{s.ic}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                        Tiada rekod pelajar dijumpai untuk tapisan ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
             <ArrowRight size={32} color="#cbd5e1" className="hidden lg:block" />
          </div>

          <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            
            <div style={{ background: '#ffffff', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                Tetapan Penempatan Baharu
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
                    <CalendarDays size={16} /> Sesi Akademik
                  </label>
                  <select 
                    value={targetSession} 
                    onChange={(e) => setTargetSession(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', outline: 'none' }}
                  >
                    <option value="">-- Pilih Sesi Baharu --</option>
                    {sessions.map(ses => (
                      <option key={ses.id} value={ses.id}>{ses.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
                    <GraduationCap size={16} /> Kelas Tingkatan
                  </label>
                  <select 
                    value={targetClass} 
                    onChange={(e) => setTargetClass(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', outline: 'none' }}
                  >
                    <option value="">-- Pilih Kelas Baharu --</option>
                    {classes.map(cls => (
                      <option key={cls.id} value={cls.id}>{cls.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
                    <Users size={16} /> Guru Pembimbing (GP)
                  </label>
                  <select 
                    value={targetTeacher} 
                    onChange={(e) => setTargetTeacher(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', outline: 'none' }}
                  >
                    <option value="">-- Tugaskan Guru Baharu --</option>
                    {teachers.map(tch => (
                      <option key={tch.id} value={tch.id}>{tch.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <button 
              onClick={handlePromoteStudents}
              disabled={isProcessing || selectedStudents.length === 0}
              style={{
                width: '100%', padding: '1rem', borderRadius: '12px', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                background: (isProcessing || selectedStudents.length === 0) ? '#94a3b8' : '#0062ff',
                color: '#ffffff', fontWeight: 700, fontSize: '1rem', cursor: (isProcessing || selectedStudents.length === 0) ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 6px rgba(0, 98, 255, 0.2)', transition: 'background 0.2s'
              }}
            >
              {isProcessing ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
              {isProcessing ? 'Sedang Memproses...' : 'Simpan Pendaftaran Baharu'}
            </button>

            <p style={{ fontSize: '0.75rem', color: '#64748b', textAlign: 'center', marginTop: '0.5rem' }}>
              Perhatian: Proses ini tidak akan memadam rekod atau laporan hafazan pelajar pada sesi sebelumnya.
            </p>

          </div>

        </div>
      </div>
    </DashboardAdminLayout>
  );
}