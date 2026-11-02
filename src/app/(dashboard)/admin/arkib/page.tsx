'use client';

import React, { useState, useEffect } from 'react';
import DashboardAdminLayout from '@/components/dashboard/DashboardAdminLayout';
import { supabase } from '@/lib/supabase';
import { 
  Archive, Search, Printer, CalendarDays, 
  GraduationCap, BookOpen, ChevronRight, Eye, 
  Loader2, FileText, ArrowLeft, BarChart2, CheckCircle, Clock
} from 'lucide-react';

// --- STRUKTUR DATA ---
interface ArchivedSession {
  id: string;
  name: string;
}

interface StudentRecord {
  id: string;
  name: string;
  matrikId: string;
  className: string;
}

interface EvaluationRecord {
  id: string;
  date: string;
  surah: string;
  halaman: string;
  markah: number;
  gred: string;
  catatan: string;
  guru_name: string;
}

interface AttendanceRecord {
  id: string;
  date: string;
  time_in: string;
  status: string;
  remarks: string;
}

export default function AdminArkibPage() {
  const [mounted, setMounted] = useState(false);
  
  // KAWALAN PAPARAN TAHAP (LEVELS)
  const [viewLevel, setViewLevel] = useState<'sessions' | 'students' | 'report'>('sessions');
  const [reportTab, setReportTab] = useState<'hafazan' | 'juzuk' | 'kehadiran'>('hafazan');

  // STATE DATA
  const [isLoading, setIsLoading] = useState(true);
  const [archivedSessions, setArchivedSessions] = useState<ArchivedSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ArchivedSession | null>(null);
  
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [isFetchingRecords, setIsFetchingRecords] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchArchivedSessions();
  }, []);

  // 1. TARIK SENARAI SESI ARKIB (LEVEL 1)
  const fetchArchivedSessions = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('academic_sessions')
        .select('id, name')
        .eq('status', 'archived')
        .order('name', { ascending: false });

      if (error) throw error;
      if (data) setArchivedSessions(data);
    } catch (error) {
      console.error('Ralat menarik data arkib:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. KLIK SESI -> TARIK PELAJAR (LEVEL 2)
  const handleSelectSession = async (session: ArchivedSession) => {
    setSelectedSession(session);
    setViewLevel('students');
    setIsLoading(true);
    setSearchQuery('');
    
    try {
      const { data: classData } = await supabase.from('classes').select('id, name');
      const { data: enrollData } = await supabase.from('class_enrollments').select('student_id, session_id, class_id');
      const { data: studentData } = await supabase.from('profiles').select('id, full_name, matrik_or_id').ilike('role', '%elajar%');

      if (studentData) {
        // Fallback: Benarkan yang sepadan sesi ATAU tiada sesi (rekod lama)
        const validEnrolls = (enrollData || []).filter((e: any) => 
          e.session_id === session.id || !e.session_id || e.session_id === ''
        );

        const mappedStudents = studentData.map((p: any) => {
          const enroll = validEnrolls.find((e: any) => e.student_id === p.id);
          const cls = classData?.find((c: any) => c.id === enroll?.class_id);
          return {
            id: p.id,
            name: p.full_name || 'Tiada Nama',
            matrikId: p.matrik_or_id || '-',
            className: cls ? cls.name : 'Tiada Rekod Kelas'
          };
        });

        mappedStudents.sort((a, b) => a.name.localeCompare(b.name));
        setStudents(mappedStudents);
        setFilteredStudents(mappedStudents);
      }
    } catch (error) {
      console.error('Ralat menarik senarai pelajar arkib:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Carian Pelajar
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredStudents(students);
    } else {
      const lowerQ = searchQuery.toLowerCase();
      setFilteredStudents(students.filter(s => 
        s.name.toLowerCase().includes(lowerQ) || 
        s.matrikId.toLowerCase().includes(lowerQ)
      ));
    }
  }, [searchQuery, students]);

  // 3. KLIK PELAJAR -> TARIK REPORT HAFAZAN & KEHADIRAN (LEVEL 3)
  const handleSelectStudent = async (student: StudentRecord) => {
    setSelectedStudent(student);
    setViewLevel('report');
    setReportTab('hafazan'); // Default tab
    setIsFetchingRecords(true);
    
    try {
      // A. Tarik Penilaian (Evaluations)
      const { data: evalData } = await supabase
        .from('evaluations')
        .select('*')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false });

      if (evalData) {
        const validEvals = evalData.filter((d: any) => 
          d.session_id === selectedSession?.id || !d.session_id || d.session_id === ''
        );
        const mappedEval = validEvals.map((d: any) => ({
          id: d.id,
          date: new Date(d.created_at).toLocaleDateString('ms-MY'),
          surah: d.surah,
          halaman: d.halaman || '-',
          markah: d.markah || 0,
          gred: d.gred || '-',
          catatan: d.catatan || '-',
          guru_name: d.guru_name || 'Guru'
        }));
        setEvaluations(mappedEval);
      } else {
        setEvaluations([]);
      }

      // B. Tarik Kehadiran (Attendance)
      const { data: attData } = await supabase
        .from('attendance')
        .select('*')
        .eq('user_id', student.id)
        .order('date', { ascending: false });

      if (attData) {
        // Fallback filter jika table attendance ada session_id kelak
        const mappedAtt = attData.map((d: any) => ({
          id: d.id,
          date: new Date(d.date).toLocaleDateString('ms-MY'),
          time_in: d.time_in || '-',
          status: d.status || 'Tidak Hadir',
          remarks: d.remarks || '-'
        }));
        setAttendance(mappedAtt);
      } else {
        setAttendance([]);
      }

    } catch (error) {
      console.error('Ralat menarik rekod laporan:', error);
    } finally {
      setIsFetchingRecords(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Navigasi Kembali
  const goBackToSessions = () => {
    setViewLevel('sessions');
    setSelectedSession(null);
    setSelectedStudent(null);
  };

  const goBackToStudents = () => {
    setViewLevel('students');
    setSelectedStudent(null);
  };

  // Kalkulasi untuk Ringkasan Juzuk/Surah
  const getSurahSummary = () => {
    const summary: Record<string, number> = {};
    evaluations.forEach(ev => {
      if (summary[ev.surah]) {
        summary[ev.surah] += 1;
      } else {
        summary[ev.surah] = 1;
      }
    });
    return Object.entries(summary).map(([surah, count]) => ({ surah, count }));
  };

  if (!mounted) return <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}></div>;

  return (
    <DashboardAdminLayout>
      {/* TAMPALAN FIX: CSS CETAKAN KUKUH (BULLETPROOF PRINT CSS) */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Tetapan Kertas Standard */
          @page { size: A4 portrait; margin: 1cm; }
          
          /* Sembunyikan segalanya pada asalnya */
          body * { visibility: hidden; background: #fff !important; }
          
          /* Hanya paparkan div dengan kelas 'print-area' */
          .print-area, .print-area * { visibility: visible !important; color: #000 !important; }
          .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 0; margin: 0; }
          
          /* Sembunyikan navigasi dan butang cetak */
          .no-print { display: none !important; }
          
          /* Paksa laporan dibuang kotak (border) dan memenuhi ruang kertas */
          .content-card { border: none !important; padding: 0 !important; box-shadow: none !important; }
          
          /* Pastikan semua 3 tab laporan dipaksa keluar di atas kertas dan rapat */
          .tab-content-container { padding: 0 !important; }
          .print-section { display: block !important; page-break-inside: avoid; margin-bottom: 20px !important; }
          
          /* Penyesuaian dakwat hitam putih yang kemas */
          .report-header { border-bottom: 2px solid #000 !important; padding-bottom: 10px !important; margin-bottom: 15px !important; background: transparent !important; }
          .report-title { font-size: 16pt !important; margin-bottom: 5px !important; }
          .report-meta { font-size: 11pt !important; margin-top: 5px !important; display: flex !important; gap: 15px !important; }
          .report-meta svg { display: none !important; } /* Sembunyikan ikon untuk jimat ruang */
          
          .print-section-title { border-bottom: 1px solid #ccc; padding-bottom: 4px !important; margin-bottom: 10px !important; font-size: 12pt !important; color: #000; }
          .print-section-title svg { display: none !important; }

          /* Jadual Padat */
          .print-friendly-table { width: 100% !important; border-collapse: collapse !important; font-size: 9pt !important; line-height: 1.2 !important; }
          .print-friendly-table th { background: transparent !important; color: #000 !important; border-bottom: 1px solid #000 !important; padding: 4px !important; font-weight: bold !important; }
          .print-friendly-table td { border-bottom: 1px solid #ccc !important; color: #000 !important; padding: 4px !important; }
          
          /* Tukar Latar Belakang Badge jadi Outline */
          .grade-badge, .att-badge, .class-badge { background: transparent !important; border: none !important; color: #000 !important; font-weight: bold !important; padding: 0 !important; }
          
          /* Grid Padat untuk Ringkasan */
          .summary-grid { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; gap: 10px !important; }
          .summary-card { border: 1px solid #000 !important; background: transparent !important; padding: 8px !important; border-radius: 4px !important; }
          .summary-card .s-title { font-size: 10pt !important; margin-bottom: 2px !important; }
          .summary-card .s-count { font-size: 8pt !important; }
          .summary-card svg { display: none !important; }
          
          .empty-box { display: none !important; }
        }
      `}} />

      <div className="arkib-container">
        
        {/* BREADCRUMBS & HEADER (Disembunyikan semasa cetakan) */}
        <div className="no-print header-card">
          <div>
            <h1 className="header-title">
              <Archive size={26} color="#dc2626" /> Pusat Arkib Institusi
            </h1>
            
            <div className="breadcrumbs">
              <span 
                className={viewLevel === 'sessions' ? 'bc-active' : 'bc-link'} 
                onClick={goBackToSessions}
              >
                Senarai Sesi Arkib
              </span>
              
              {selectedSession && (
                <>
                  <ChevronRight size={14} color="#94a3b8" />
                  <span 
                    className={viewLevel === 'students' ? 'bc-active' : 'bc-link'} 
                    onClick={goBackToStudents}
                  >
                    {selectedSession.name}
                  </span>
                </>
              )}
              
              {selectedStudent && (
                <>
                  <ChevronRight size={14} color="#94a3b8" />
                  <span className="bc-active">
                    Laporan {selectedStudent.name}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* =========================================================
            LEVEL 1: SENARAI SESI ARKIB
        ========================================================= */}
        {viewLevel === 'sessions' && (
          <div className="content-card">
            <h2 className="section-title"><CalendarDays size={20}/> Arkib Sesi Akademik Terbatal / Tamat</h2>
            
            {isLoading ? (
              <div className="loader-box"><Loader2 className="animate-spin" size={30} color="#cbd5e1" /></div>
            ) : archivedSessions.length === 0 ? (
              <div className="empty-box">Tiada rekod sesi arkib ditemui.</div>
            ) : (
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: '80px', textAlign: 'center' }}>Bil.</th>
                      <th>Nama Sesi Akademik (Arkib)</th>
                      <th style={{ width: '150px', textAlign: 'center' }}>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {archivedSessions.map((session, idx) => (
                      <tr key={session.id}>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{session.name}</td>
                        <td style={{ textAlign: 'center' }}>
                          <button className="btn-lihat" onClick={() => handleSelectSession(session)}>
                            <Eye size={16}/> Lihat Sesi
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            LEVEL 2: SENARAI PELAJAR DALAM SESI
        ========================================================= */}
        {viewLevel === 'students' && selectedSession && (
          <div className="content-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
              <h2 className="section-title" style={{ margin: 0 }}>
                <GraduationCap size={20}/> Senarai Pelajar ({selectedSession.name})
              </h2>
              
              <div className="search-box">
                <Search size={16} color="#94a3b8" className="search-icon" />
                <input 
                  type="text" 
                  placeholder="Cari nama atau No. Pelajar..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-input"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="loader-box"><Loader2 className="animate-spin" size={30} color="#cbd5e1" /></div>
            ) : filteredStudents.length === 0 ? (
              <div className="empty-box">Tiada pelajar berdaftar untuk carian/sesi ini.</div>
            ) : (
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px', textAlign: 'center' }}>Bil.</th>
                      <th style={{ width: '150px' }}>No. Pelajar</th>
                      <th>Nama Pelajar</th>
                      <th>Nama Kelas Sesi {selectedSession.name}</th>
                      <th style={{ width: '120px', textAlign: 'center' }}>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, idx) => (
                      <tr key={student.id}>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ color: '#475569', fontWeight: 600 }}>{student.matrikId}</td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{student.name}</td>
                        <td>
                          <span className="class-badge">{student.className}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className="btn-lihat" onClick={() => handleSelectStudent(student)}>
                            <FileText size={16}/> Lihat
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            LEVEL 3: LAPORAN PENUH (TABS & PRINT ALL)
        ========================================================= */}
        {/* TAMPALAN FIX: Menambah 'print-area' supaya ini sahaja yang dicetak */}
        {viewLevel === 'report' && selectedStudent && selectedSession && (
          <div className="content-card report-wrapper print-area">
            
            {/* Header Laporan */}
            <div className="report-header">
              <div>
                <h2 className="report-title">Laporan Penilaian Arkib Pelajar</h2>
                <div className="report-meta">
                  <span><GraduationCap size={16}/> {selectedStudent.name}</span>
                  <span><BookOpen size={16}/> {selectedStudent.matrikId}</span>
                  <span><CalendarDays size={16}/> Sesi: {selectedSession.name}</span>
                  <span><Archive size={16}/> Kelas: {selectedStudent.className}</span>
                </div>
              </div>
              <button onClick={handlePrint} className="print-btn no-print">
                <Printer size={18} /> Cetak Semua (Print All)
              </button>
            </div>

            {/* Navigasi Tab (Hanya dipapar di skrin) */}
            <div className="tab-nav no-print">
              <button 
                className={`tab-btn ${reportTab === 'hafazan' ? 'tab-active' : ''}`}
                onClick={() => setReportTab('hafazan')}
              >
                Laporan Prestasi Hafazan
              </button>
              <button 
                className={`tab-btn ${reportTab === 'juzuk' ? 'tab-active' : ''}`}
                onClick={() => setReportTab('juzuk')}
              >
                Ringkasan Jumlah Surah/Juzuk
              </button>
              <button 
                className={`tab-btn ${reportTab === 'kehadiran' ? 'tab-active' : ''}`}
                onClick={() => setReportTab('kehadiran')}
              >
                Laporan Kehadiran
              </button>
            </div>

            {isFetchingRecords ? (
              <div className="loader-box"><Loader2 className="animate-spin" size={30} color="#cbd5e1" /></div>
            ) : (
              <div className="tab-content-container">
                
                {/* --- TAB 1: PRESTASI HAFAZAN --- */}
                {/* Kelas 'print-section' dan 'show-on-print' memastikan ia dipapar di atas kertas cetakan tanpa mengira tab apa yang dipilih di skrin */}
                <div className={`print-section ${reportTab === 'hafazan' ? 'active-screen' : 'hidden-screen'}`}>
                  <h3 className="print-section-title"><FileText size={18}/> 1. Laporan Prestasi Hafazan (Tasmik)</h3>
                  {evaluations.length === 0 ? (
                    <div className="empty-box">Tiada rekod hafazan direkodkan.</div>
                  ) : (
                    <table className="custom-table print-friendly-table">
                      <thead>
                        <tr>
                          <th>Tarikh</th>
                          <th>Surah</th>
                          <th>Halaman</th>
                          <th style={{ textAlign: 'center' }}>Markah</th>
                          <th style={{ textAlign: 'center' }}>Gred</th>
                          <th>Guru Penilai</th>
                          <th>Catatan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evaluations.map((ev, idx) => (
                          <tr key={idx}>
                            <td>{ev.date}</td>
                            <td style={{ fontWeight: 600 }}>{ev.surah}</td>
                            <td>{ev.halaman}</td>
                            <td style={{ textAlign: 'center', fontWeight: 700 }}>{ev.markah}%</td>
                            <td style={{ textAlign: 'center' }}>
                              <span className={`grade-badge ${ev.gred === 'Mumtaz' ? 'g-mumtaz' : ev.gred === 'Jayyid Jiddan' ? 'g-jj' : ev.gred === 'Jayyid' ? 'g-jayyid' : 'g-maqbul'}`}>
                                {ev.gred}
                              </span>
                            </td>
                            <td>{ev.guru_name}</td>
                            <td style={{ fontSize: '0.85rem' }}>{ev.catatan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* --- TAB 2: RINGKASAN JUMLAH JUZUK/SURAH --- */}
                <div className={`print-section ${reportTab === 'juzuk' ? 'active-screen' : 'hidden-screen'}`} style={{ marginTop: '2rem' }}>
                  <h3 className="print-section-title"><BarChart2 size={18}/> 2. Ringkasan Hafazan Surah (Jumlah Semakan)</h3>
                  
                  {evaluations.length === 0 ? (
                    <div className="empty-box">Tiada data untuk dirumuskan.</div>
                  ) : (
                    <div className="summary-grid">
                      {getSurahSummary().map((item, idx) => (
                        <div key={idx} className="summary-card">
                          <div className="s-title">{item.surah}</div>
                          <div className="s-count"><CheckCircle size={16} color="#059669"/> Disemak sebanyak {item.count} kali</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* --- TAB 3: LAPORAN KEHADIRAN --- */}
                <div className={`print-section ${reportTab === 'kehadiran' ? 'active-screen' : 'hidden-screen'}`} style={{ marginTop: '2rem' }}>
                  <h3 className="print-section-title"><Clock size={18}/> 3. Laporan Kehadiran Kelas</h3>
                  {attendance.length === 0 ? (
                    <div className="empty-box">Tiada rekod kehadiran direkodkan.</div>
                  ) : (
                    <table className="custom-table print-friendly-table">
                      <thead>
                        <tr>
                          <th style={{ width: '60px', textAlign: 'center' }}>Bil.</th>
                          <th>Tarikh</th>
                          <th>Masa Rekod</th>
                          <th>Status Kehadiran</th>
                          <th>Catatan Kehadiran</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendance.map((att, idx) => (
                          <tr key={idx}>
                            <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                            <td style={{ fontWeight: 600 }}>{att.date}</td>
                            <td>{att.time_in}</td>
                            <td>
                              <span className={`att-badge ${att.status === 'Hadir' || att.status === 'Hadir Online' ? 'att-hadir' : 'att-absen'}`}>
                                {att.status}
                              </span>
                            </td>
                            <td style={{ fontSize: '0.85rem' }}>{att.remarks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

              </div>
            )}
          </div>
        )}

      </div>

      <style jsx>{`
        .arkib-container {
          max-width: 1100px;
          margin: 0 auto;
          padding-bottom: 4rem;
        }
        
        .header-card {
          background: #ffffff;
          padding: 1.5rem 2rem;
          border-radius: 16px;
          border: 1px solid #eef2f6;
          margin-bottom: 1.5rem;
        }
        
        .header-title {
          margin: 0 0 0.75rem 0;
          font-size: 1.4rem;
          font-weight: 800;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }

        .breadcrumbs {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.85rem;
          font-weight: 600;
        }
        
        .bc-link {
          color: #0062ff;
          cursor: pointer;
        }
        .bc-link:hover { text-decoration: underline; }
        .bc-active { color: #64748b; }

        .content-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #eef2f6;
          padding: 1.5rem;
        }

        .section-title {
          margin: 0 0 1.5rem 0;
          font-size: 1.2rem;
          font-weight: 800;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .loader-box, .empty-box {
          display: flex;
          justify-content: center;
          padding: 3rem;
          color: #94a3b8;
          font-size: 0.9rem;
          text-align: center;
          background: #f8fafc;
          border-radius: 12px;
          border: 1px dashed #cbd5e1;
        }

        /* JADUAL UMUM */
        .table-responsive {
          width: 100%;
          overflow-x: auto;
        }
        .custom-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.9rem;
        }
        .custom-table th {
          background: #f8fafc;
          padding: 0.85rem 1rem;
          text-align: left;
          font-weight: 700;
          color: #475569;
          border-bottom: 2px solid #e2e8f0;
        }
        .custom-table td {
          padding: 1rem;
          border-bottom: 1px solid #f1f5f9;
          color: #0f172a;
          vertical-align: middle;
        }
        
        /* BUTANG & BADGES */
        .btn-lihat {
          background: #eff6ff;
          color: #0062ff;
          border: 1px solid #bfdbfe;
          padding: 0.4rem 0.85rem;
          border-radius: 6px;
          font-weight: 700;
          font-size: 0.8rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          transition: all 0.2s;
        }
        .btn-lihat:hover { background: #0062ff; color: #fff; }

        .search-box {
          position: relative;
          min-width: 250px;
        }
        .search-icon {
          position: absolute;
          left: 10px;
          top: 50%;
          transform: translateY(-50%);
        }
        .search-input {
          width: 100%;
          padding: 0.55rem 1rem 0.55rem 2.2rem;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          font-size: 0.85rem;
          outline: none;
        }
        
        .class-badge {
          background: #f1f5f9;
          color: #475569;
          padding: 0.3rem 0.75rem;
          border-radius: 20px;
          font-size: 0.8rem;
          font-weight: 700;
        }

        .grade-badge, .att-badge {
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          font-size: 0.8rem;
          font-weight: 700;
          display: inline-block;
        }
        .g-mumtaz { background: #dcfce7; color: #166534; }
        .g-jj { background: #e0f2fe; color: #0369a1; }
        .g-jayyid { background: #fef9c3; color: #854d0e; }
        .g-maqbul { background: #f3f4f6; color: #374151; }
        
        .att-hadir { background: #dcfce7; color: #166534; }
        .att-absen { background: #fef2f2; color: #991b1b; }

        /* HEADER LAPORAN PELAJAR */
        .report-wrapper { padding: 0; overflow: hidden; }
        .report-header {
          padding: 1.5rem;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 1rem;
        }
        .report-title {
          margin: 0 0 0.5rem 0;
          font-size: 1.4rem;
          font-weight: 800;
          color: #0f172a;
        }
        .report-meta {
          display: flex;
          gap: 1.5rem;
          color: #475569;
          font-size: 0.85rem;
          font-weight: 600;
          flex-wrap: wrap;
        }
        .report-meta span { display: flex; alignItems: center; gap: 4px; }
        
        .print-btn {
          background: #0f172a;
          color: #fff;
          border: none;
          padding: 0.65rem 1.25rem;
          border-radius: 8px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.9rem;
        }

        /* TAB NAVIGASI DI SKRIN */
        .tab-nav {
          display: flex;
          border-bottom: 1px solid #e2e8f0;
          background: #fff;
          padding: 0 1.5rem;
          gap: 1.5rem;
        }
        .tab-btn {
          background: none;
          border: none;
          padding: 1rem 0.5rem;
          font-size: 0.9rem;
          font-weight: 700;
          color: #64748b;
          cursor: pointer;
          border-bottom: 3px solid transparent;
        }
        .tab-active {
          color: #0062ff;
          border-bottom-color: #0062ff;
        }

        .tab-content-container {
          padding: 1.5rem;
        }

        .print-section-title {
          margin: 0 0 1rem 0;
          font-size: 1.1rem;
          font-weight: 800;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        /* RINGKASAN JUZUK GRID */
        .summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 1rem;
        }
        .summary-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          padding: 1rem;
          border-radius: 10px;
        }
        .summary-card .s-title { font-weight: 800; color: #0f172a; font-size: 1.05rem; margin-bottom: 0.4rem; }
        .summary-card .s-count { font-size: 0.8rem; color: #059669; font-weight: 600; display: flex; align-items: center; gap: 4px; }

        /* LOGIK PAPARAN SKRIN VS CETAKAN */
        .active-screen { display: block; }
        .hidden-screen { display: none; }
      `}</style>
    </DashboardAdminLayout>
  );
}