'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import DashboardGuruLayout from '@/components/dashboard/DashboardGuruLayout';
import { supabase } from '@/lib/supabase';
import { StudentProfile } from '@/lib/teacherService';
import { 
  BookOpen, Send, Loader2, 
  CheckCircle2, Trash2, X, Users, BellRing, Video, Lock, PhoneCall,
  ClipboardCheck, XCircle, ChevronDown, ChevronUp
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';

const LiveKitRoomView = dynamic(() => import('@/components/video/LiveKitRoomView'), { ssr: false });

interface SurahMeta {
  number: number;
  englishName: string;
  name: string;
}

interface AyahData {
  number: number;
  numberInSurah: number;
  text: string;
  page: number;
}

interface RecordedError {
  id: string;
  ayahNum: number;
  type: 'Tajwid / Dengung' | 'Kelancaran Sangkut' | 'Salah Baris' | 'Makhraj Huruf';
  selectedText: string;
}

const ERROR_CONFIG: Record<RecordedError['type'], { cssClass: string; bg: string; border: string; color: string }> = {
  'Tajwid / Dengung': { cssClass: 'errorTajwid', bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
  'Kelancaran Sangkut': { cssClass: 'errorKelancaran', bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
  'Salah Baris': { cssClass: 'errorBaris', bg: '#fef2f2', border: '#fecaca', color: '#b91c1c' },
  'Makhraj Huruf': { cssClass: 'errorMakhraj', bg: '#f5f3ff', border: '#ddd6fe', color: '#6d28d9' }
};

const isValidUUID = (val: any): boolean => {
  if (typeof val !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
};

export default function StudioTasmikLivePage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
        <Loader2 className="animate-spin" size={40} color="#0062ff" />
      </div>
    }>
      <StudioTasmikContent />
    </Suspense>
  );
}

function StudioTasmikContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [teacherId, setTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('Memuatkan...');
  const [isProfileLoaded, setIsProfileLoaded] = useState(false);
  const [senaraiPelajar, setSenaraiPelajar] = useState<StudentProfile[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [rekodTerakhir, setRekodTerakhir] = useState<any>(null);

  const [passingMark, setPassingMark] = useState<number>(80);
  const [minMumtaz, setMinMumtaz] = useState<number>(90);
  const [minJjiddan, setMinJjiddan] = useState<number>(80);
  const [minJayyid, setMinJayyid] = useState<number>(70);
  const [minMaqbul, setMinMaqbul] = useState<number>(50);
  const [activeSession, setActiveSession] = useState<{id: string, name: string} | null>(null);

  const [waitingStudent, setWaitingStudent] = useState<{ id: string; name: string; time: string; matrik: string } | null>(null);
  const [waitingStudentsMap, setWaitingStudentsMap] = useState<Record<string, { name: string; time: string; matrik: string }>>({});

  const dismissedStudentsRef = useRef<Set<string>>(new Set());
  const isCallActiveRef = useRef(false);
  const waitingChannelRef = useRef<any>(null);

  const [isCallActive, setIsCallActive] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isCallingStudent, setIsCallingStudent] = useState(false);
  const [callStatus, setCallStatus] = useState<'idle' | 'calling' | 'connected'>('idle');

  // KAWALAN SKRIN HP & TABLET
  const [mobileTab, setMobileTab] = useState<'mushaf' | 'panel'>('mushaf');
  const [isMobileHeaderCollapsed, setIsMobileHeaderCollapsed] = useState(false);

  useEffect(() => {
    isCallActiveRef.current = isCallActive;
    if (isCallActive) {
      setIsMobileHeaderCollapsed(true); // Jimatkan ruang atas di HP apabila panggilan bermula
    }
  }, [isCallActive]);

  const [surahsList, setSurahsList] = useState<SurahMeta[]>([]);
  const [selectedSurahId, setSelectedSurahId] = useState<number>(2);
  const [selectedPage, setSelectedPage] = useState<number>(2);
  const [availablePages, setAvailablePages] = useState<number[]>([]);
  const [ayahs, setAyahs] = useState<AyahData[]>([]);
  const [isLoadingQuran, setIsLoadingQuran] = useState(true);

  const [recordedErrors, setRecordedErrors] = useState<RecordedError[]>([]);
  const [score, setScore] = useState<number>(100);
  const [selectedGrade, setSelectedGrade] = useState('Mumtaz');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const [activeAyahForError, setActiveAyahForError] = useState<number | null>(null);
  const [highlightedText, setHighlightedText] = useState<string>('');

  const playNotificationChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {}
  };

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const { data: setData } = await supabase.from('settings').select('*').limit(1).maybeSingle();
        if (setData) {
          if (setData.passing_mark !== undefined) setPassingMark(setData.passing_mark);
          if (setData.min_mumtaz !== undefined) setMinMumtaz(setData.min_mumtaz);
          if (setData.min_jjiddan !== undefined) setMinJjiddan(setData.min_jjiddan);
          if (setData.min_jayyid !== undefined) setMinJayyid(setData.min_jayyid);
          if (setData.min_maqbul !== undefined) setMinMaqbul(setData.min_maqbul);
        }

        const { data: sessData } = await supabase
          .from('academic_sessions')
          .select('id, name')
          .eq('status', 'active')
          .maybeSingle();
          
        if (sessData) {
          setActiveSession(sessData);
        } else {
          setActiveSession(null);
          setSenaraiPelajar([]);
          setSelectedStudentId('');
          setIsProfileLoaded(true);
          setTeacherName('Tiada Sesi Aktif');
          return;
        }

        const { data: authData } = await supabase.auth.getUser();
        if (!authData?.user) return;
        const currentTeacherId = authData.user.id;
        setTeacherId(currentTeacherId);

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', currentTeacherId)
          .maybeSingle();

        const currentGuruName = profile?.full_name || 'Guru Pentasmik';
        setTeacherName(currentGuruName);

        const clean = (n: string) => 
          (n || '').replace(/^(ustaz|ustazah|cikgu|guru|en|encik|tuan|puan)\s+/i, '').trim().toLowerCase();

        const myNameClean = clean(currentGuruName);
        const myFirstName = myNameClean.split(' ')[0];

        const isTeacherMatch = (nameToCheck: any) => {
          if (!nameToCheck || typeof nameToCheck !== 'string') return false;
          const targetClean = clean(nameToCheck);
          if (!targetClean || targetClean.length < 3) return false;
          if (targetClean === myNameClean) return true;
          if (myFirstName.length >= 3 && targetClean.split(' ')[0] === myFirstName) return true;
          if (myNameClean.includes(targetClean) || targetClean.includes(myNameClean)) return true;
          return false;
        };

        const assignedClassIds = new Set<string>();

        try {
          const { data: classesData } = await supabase.from('classes').select('*');
          if (classesData) {
            classesData.forEach((c: any) => {
              const matchId = (c.teacher_id && c.teacher_id === currentTeacherId) || (c.guru_id && c.guru_id === currentTeacherId);
              const matchName = isTeacherMatch(c.teacher_name) || isTeacherMatch(c.teacher) || isTeacherMatch(c.guru);
              if (matchId || matchName) {
                if (c.id) assignedClassIds.add(String(c.id).trim());
              }
            });
          }
        } catch (e) {
          console.error('Ralat menarik kelas guru:', e);
        }

        if (profile?.class_id) assignedClassIds.add(String(profile.class_id).trim());

        const activeClassIdsArr = Array.from(assignedClassIds);
        let validStudentIds: string[] = [];

        if (activeClassIdsArr.length > 0 && sessData) {
          const { data: enrollments } = await supabase
            .from('class_enrollments')
            .select('student_id')
            .eq('session_id', sessData.id)
            .in('class_id', activeClassIdsArr)
            .eq('status', 'Aktif');
            
          if (enrollments && enrollments.length > 0) {
            validStudentIds = enrollments.map(e => e.student_id);
          }
        }

        if (validStudentIds.length === 0) {
          setSenaraiPelajar([]);
          setSelectedStudentId('');
          setIsProfileLoaded(true);
          return;
        }

        const { data: pelajarList } = await supabase
          .from('profiles')
          .select('*')
          .in('id', validStudentIds)
          .order('full_name', { ascending: true });

        const filteredPelajar = (pelajarList || []) as StudentProfile[];

        if (filteredPelajar.length > 0) {
          setSenaraiPelajar(filteredPelajar);
          const targetStudentId = searchParams.get('studentId');
          if (targetStudentId && filteredPelajar.some(p => p.id === targetStudentId)) {
            setSelectedStudentId(targetStudentId);
          } else {
            setSelectedStudentId(filteredPelajar[0].id);
          }
        } else {
          setSenaraiPelajar([]);
          setSelectedStudentId('');
        }
      } catch (err) {
        console.error('Ralat menarik data Supabase:', err);
      } finally {
        setIsProfileLoaded(true);
      }
    };

    fetchInitialData();
  }, [searchParams]);

  useEffect(() => {
    const calculatedScore = Math.max(0, 100 - (recordedErrors.length * 2));
    setScore(calculatedScore);
  }, [recordedErrors.length]);

  useEffect(() => {
    if (score >= minMumtaz) setSelectedGrade('Mumtaz');
    else if (score >= minJjiddan) setSelectedGrade('Jayyid Jiddan');
    else if (score >= minJayyid) setSelectedGrade('Jayyid');
    else if (score >= minMaqbul) setSelectedGrade('Maqbul');
    else setSelectedGrade('Rasib');
  }, [score, minMumtaz, minJjiddan, minJayyid, minMaqbul]);

  useEffect(() => {
    const urlStudentId = searchParams.get('studentId');
    if (urlStudentId && isValidUUID(urlStudentId) && isProfileLoaded && senaraiPelajar.length > 0) {
      if (!isCallActive && selectedStudentId === urlStudentId) {
        handleInviteStudent(urlStudentId);
      }
    }
  }, [isProfileLoaded, searchParams, senaraiPelajar]);

  useEffect(() => {
    const waitingChannel = supabase.channel('tasmik_waiting_room');
    waitingChannelRef.current = waitingChannel;

    waitingChannel
      .on('broadcast', { event: 'student_waiting' }, (payload) => {
        const data = payload?.payload;
        if (!data) return;

        const timeNow = data.time || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const studentName = data.studentName || 'Pelajar';
        const sId = data.studentId;
        const matrik = data.matrik_or_id || '';

        const isDismissed = (sId && dismissedStudentsRef.current.has(sId)) || 
                            dismissedStudentsRef.current.has(studentName);

        if (isCallActiveRef.current || isDismissed) {
          if (sId) {
            setWaitingStudentsMap(prev => ({
              ...prev,
              [sId]: { name: studentName, time: timeNow, matrik }
            }));
          }
          return;
        }

        setWaitingStudent({ id: sId || '', name: studentName, time: timeNow, matrik });

        if (sId) {
          setWaitingStudentsMap(prev => ({
            ...prev,
            [sId]: { name: studentName, time: timeNow, matrik }
          }));

          setSenaraiPelajar(prev => {
            const exists = prev.some(p => p.id === sId);
            if (!exists) {
              return [{ id: sId, full_name: studentName, matrik_or_id: matrik, role: 'pelajar' } as StudentProfile, ...prev];
            }
            return prev;
          });

          setSelectedStudentId(prev => (prev ? prev : sId));
        }

        playNotificationChime();
      })
      .subscribe();

    return () => {
      waitingChannelRef.current = null;
      supabase.removeChannel(waitingChannel);
    };
  }, []);

  useEffect(() => {
    if (!isCallActive) return;
    const timer = setInterval(() => setCallDuration(prev => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [isCallActive]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!selectedStudentId || !isValidUUID(selectedStudentId)) {
      setRekodTerakhir(null);
      return;
    }

    const fetchLastRecord = async () => {
      try {
        const { data: lastEval } = await supabase
          .from('evaluations')
          .select('*')
          .eq('student_id', selectedStudentId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        setRekodTerakhir(lastEval || null);
      } catch {
        setRekodTerakhir(null);
      }
    };

    fetchLastRecord();
  }, [selectedStudentId]);

  useEffect(() => {
    const syncLastRecord = async () => {
      if (rekodTerakhir && surahsList.length > 0) {
        const found = surahsList.find(s => s.englishName === rekodTerakhir.surah || s.name === rekodTerakhir.surah);
        if (found) {
          setSelectedSurahId(found.number);
          if (rekodTerakhir.halaman && rekodTerakhir.halaman !== 'Penuh') {
            const pageNum = Number(rekodTerakhir.halaman);
            if (!isNaN(pageNum) && pageNum > 0) setSelectedPage(pageNum);
          }
        }
      }
    };
    syncLastRecord();
  }, [rekodTerakhir, surahsList]);

  useEffect(() => { 
    fetch('https://api.alquran.cloud/v1/surah')
      .then(res => res.json())
      .then(data => { 
        if (data.data) {
          const formattedSurahs = data.data.map((s: any) => {
            if (s.englishName === 'Aal-i-Imraan') s.englishName = 'Ali-Imran';
            if (s.englishName === 'Al-Faatiha') s.englishName = 'Al-Fatihah';
            return s;
          });
          setSurahsList(formattedSurahs);
        }
      }); 
  }, []);

  useEffect(() => {
    setIsLoadingQuran(true);
    fetch(`https://api.alquran.cloud/v1/surah/${selectedSurahId}/quran-uthmani`)
      .then(res => res.json())
      .then(data => {
        const fetchedAyahs = data.data?.ayahs || [];
        setAyahs(fetchedAyahs);
        const pages = Array.from(new Set(fetchedAyahs.map((a: AyahData) => a.page))) as number[];
        const sortedPages = pages.sort((a, b) => a - b);
        setAvailablePages(sortedPages);
        setSelectedPage(prev => sortedPages.includes(prev) ? prev : sortedPages[0]);
        setIsLoadingQuran(false);
      })
      .catch(() => setIsLoadingQuran(false));
  }, [selectedSurahId]);

  const handleSurahChange = async (e: any) => {
    const surahId = Number(e.target.value);
    if (!surahId) return;
    setSelectedSurahId(surahId);
    setIsLoadingQuran(true);
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahId}`);
      const data = await res.json();
      if (data.data && data.data.ayahs) setSelectedPage(data.data.ayahs[0].page);
    } catch (error) {
      console.error("Gagal menukar surah:", error);
    } finally {
      setIsLoadingQuran(false);
    }
  };

  const handleMouseUpTextSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const selectedString = selection.toString().trim();
    if (selectedString && selectedString.length > 1) {
      let node: HTMLElement | null = selection.anchorNode?.parentElement || null;
      while (node && !node.getAttribute('data-ayah')) {
        node = node.parentElement;
      }

      if (node) {
        const ayahNum = parseInt(node.getAttribute('data-ayah') || '0');
        if (ayahNum > 0) {
          setActiveAyahForError(ayahNum);
          setHighlightedText(selectedString);
        }
      }
      selection.removeAllRanges();
    }
  };

  // KHAS SKRIN SENTUH (HP/TAB): Klik pada nombor ayat untuk tanda ralat pantas tanpa perlu highlight
  const handleQuickTapAyah = (ayahNum: number) => {
    setActiveAyahForError(ayahNum);
    setHighlightedText(`Ayat ${ayahNum}`);
  };

  const formatAyahText = (text: string, ayahNum: number) => {
    let formattedText = text;
    if (selectedSurahId !== 1 && selectedSurahId !== 9 && ayahNum === 1) {
      const basmalahPattern = /^\s*ب[\u064B-\u065F\u0670]*س[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*\s*[ٱاإآ][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ه[\u064B-\u065F\u0670]*\s*[ٱاإآ][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670\u0640]*ن[\u064B-\u065F\u0670]*\s*[ٱاإآ][\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*ي[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*/u;
      formattedText = formattedText.replace(basmalahPattern, '').trim();
    }
    const lafazRegex = /(ٱللَّهِ|ٱللَّهُ|ٱللَّهَ|لِلَّهِ|اللَّهِ|اللَّهُ|اللَّهَ)/g;
    formattedText = formattedText.replace(lafazRegex, '<span style="color:#059669;font-weight:bold;">$1</span>');

    const errorsForThisAyah = recordedErrors.filter(e => e.ayahNum === ayahNum && e.selectedText && !e.selectedText.startsWith('Ayat '));
    errorsForThisAyah.forEach(err => {
      const theme = ERROR_CONFIG[err.type];
      formattedText = formattedText.replace(
        err.selectedText, 
        `<span style="background:${theme.bg};border-bottom:2px solid ${theme.border};color:${theme.color};border-radius:4px;padding:0 2px;">${err.selectedText}</span>`
      );
    });
    return formattedText;
  };

  const handleAddError = (errorType: RecordedError['type']) => {
    if (activeAyahForError) {
      setRecordedErrors(prev => [
        ...prev, 
        { id: Date.now().toString(), ayahNum: activeAyahForError, type: errorType, selectedText: highlightedText }
      ]);
    }
    setActiveAyahForError(null);
    setHighlightedText('');
  };

  const handleRemoveError = (id: string) => setRecordedErrors(prev => prev.filter(e => e.id !== id));

  const handleDismissWaiting = () => {
    if (waitingStudent) {
      if (waitingStudent.id) dismissedStudentsRef.current.add(waitingStudent.id);
      if (waitingStudent.name) dismissedStudentsRef.current.add(waitingStudent.name);
    }
    setWaitingStudent(null);
  };

  const handleInviteStudent = async (targetStudentId?: string) => {
    if (waitingStudent) {
      if (waitingStudent.id) dismissedStudentsRef.current.add(waitingStudent.id);
      if (waitingStudent.name) dismissedStudentsRef.current.add(waitingStudent.name);
    }
    setWaitingStudent(null);

    let activeTargetId = targetStudentId || selectedStudentId;

    if (!isValidUUID(activeTargetId)) {
      const foundInList = senaraiPelajar.find(p => p.id === activeTargetId || p.full_name === waitingStudent?.name);
      if (foundInList && isValidUUID(foundInList.id)) {
        activeTargetId = foundInList.id;
      }
    }

    if (activeTargetId) {
      dismissedStudentsRef.current.add(activeTargetId);
      setSelectedStudentId(activeTargetId);
    }

    setIsCallingStudent(true);
    setCallStatus('calling');
    setIsCallActive(true);

    try {
      const studentObj = senaraiPelajar.find(p => p.id === activeTargetId);
      const studentName = studentObj?.full_name || waitingStudent?.name || 'Pelajar';
      const dynamicRoomName = teacherId ? `Bilik-Tasmik-${teacherId}` : 'Bilik-Tasmik-Umum';

      const callPayload = {
        studentId: activeTargetId,
        teacherId: teacherId,
        roomName: dynamicRoomName
      };

      if (waitingChannelRef.current) {
        waitingChannelRef.current.send({
          type: 'broadcast',
          event: 'call_started',
          payload: callPayload
        });
      } else {
        const tempCh = supabase.channel('tasmik_waiting_room');
        tempCh.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            tempCh.send({
              type: 'broadcast',
              event: 'call_started',
              payload: callPayload
            });
            setTimeout(() => supabase.removeChannel(tempCh), 3000);
          }
        });
      }

      if (isValidUUID(activeTargetId)) {
        const notifPayload: any = {
          user_id: activeTargetId,
          type: 'live_call',
          title: 'Panggilan Tasmik Live (Segera)',
          message: `Guru ${teacherName} sedang menunggu anda di Studio Tasmik Online. Sila masuk sekarang.`,
          is_read: false
        };

        if (isValidUUID(teacherId)) notifPayload.sender_id = teacherId;

        const { data: newNotif, error: notifErr } = await supabase
          .from('notifications')
          .insert([notifPayload])
          .select()
          .single();

        if (!notifErr && newNotif?.id) {
          const intervalChecker = setInterval(async () => {
            const { data: check } = await supabase
              .from('notifications')
              .select('is_read')
              .eq('id', newNotif.id)
              .single();

            if (check?.is_read === true) {
              setCallStatus('connected');
              setSuccessMsg(`${studentName} telah menyahut panggilan dan berada dalam bilik live!`);
              clearInterval(intervalChecker);
            }
          }, 2000);
          setTimeout(() => clearInterval(intervalChecker), 120000);
        }
      }

      setSuccessMsg(`Panggilan telah dimulakan bersama ${studentName}!`);
    } catch (err: any) {
      console.error('Ralat menyambungkan panggilan:', err);
    } finally {
      setIsCallingStudent(false);
    }
  };

  const handleEndCall = () => {
    setIsCallActive(false);
    setCallStatus('idle');
    setCallDuration(0);
    setIsMobileHeaderCollapsed(false);
  };

  const handleSubmitPenilaian = async () => {
    if (!selectedStudentId) {
      alert('Sila pilih pelajar terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const surahName = surahsList.find(s => s.number === Number(selectedSurahId))?.englishName || 'Surah Al-Quran';
      const studentObj = senaraiPelajar.find(p => p.id === selectedStudentId);
      const studentName = studentObj?.full_name || 'Pelajar';

      const isPass = score >= minMaqbul;
      const passText = isPass ? 'LULUS (Mencapai Standard)' : 'GAGAL (Perlu Ulang Segera)';

      const combinedNotes = recordedErrors.length > 0 
        ? `Markah: ${score}%. Status: ${passText}. Terdapat ${recordedErrors.length} kesalahan dikesan dalam sesi Live. ${notes ? 'Catatan: ' + notes : ''}`
        : `Markah: ${score}%. Status: ${passText}. Tahniah! Bacaan lancar tanpa kesalahan dalam sesi Live. ${notes ? 'Catatan: ' + notes : ''}`;

      if (isValidUUID(selectedStudentId) && isValidUUID(teacherId)) {
        await supabase
          .from('evaluations')
          .insert([{
            student_id: selectedStudentId,
            teacher_id: teacherId,
            session_id: activeSession?.id || null,
            markah: score, 
            is_pass: isPass, 
            surah: surahName,
            halaman: String(selectedPage),
            gred: selectedGrade,
            catatan: combinedNotes,
            type: 'Live',
            error_records: JSON.stringify(recordedErrors)
          }]);

        await supabase
          .from('notifications')
          .insert([{
            user_id: selectedStudentId,
            sender_id: teacherId,
            type: 'teguran',
            title: `Gred Semakan Tasmik Live: ${selectedGrade} (${score}%)`,
            message: combinedNotes
          }]);
      }

      setSuccessMsg(`Penilaian Tasmik Online untuk ${studentName} berjaya dihantar!`);
      setRecordedErrors([]);
      setNotes('');
      setScore(100);
      handleEndCall();

      setTimeout(() => {
        setSuccessMsg('');
        router.push('/guru/dashboard');
      }, 2000);

    } catch (err: any) {
      alert('Gagal menghantar rekod: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayAyahs = ayahs.filter(a => a.page === selectedPage);
  const activeStudent = senaraiPelajar.find(p => p.id === selectedStudentId);
  const activeStudentName = activeStudent?.full_name || (senaraiPelajar.length === 0 ? 'Tiada Pelajar Di-Assign' : 'Pilih Pelajar');
  const activeDynamicRoomName = teacherId ? `Bilik-Tasmik-${teacherId}` : 'Bilik-Tasmik-Umum';

  const isPass = score >= minMaqbul;

  // Komponen Video Boleh Diguna Semula (Supaya tidak unmount bila tukar tab di HP)
  const renderVideoBox = () => (
    !isCallActive ? (
      <div style={{ background: '#0f172a', borderRadius: '14px', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '195px', padding: '1rem', textAlign: 'center', color: '#94a3b8' }}>
        <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#1e293b', color: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.5rem', border: '1px solid #334155' }}>
          <Video size={19} />
        </div>
        <h4 style={{ margin: '0 0 0.2rem 0', color: '#f8fafc', fontSize: '0.86rem', fontWeight: 700 }}>
          Kamera Belum Bersambung
        </h4>
        <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.72rem', color: '#64748b', lineHeight: 1.35, maxWidth: '240px' }}>
          {waitingStudentsMap[selectedStudentId] 
            ? `${activeStudentName} kini sedia di bilik menunggu!` 
            : 'Pilih pelajar dan klik Mulakan Panggilan.'}
        </p>
        <button type="button" onClick={() => handleInviteStudent()} disabled={!selectedStudentId || isCallingStudent} style={{ background: waitingStudentsMap[selectedStudentId] ? '#059669' : '#0062ff', color: '#ffffff', border: 'none', padding: '0.5rem 1.1rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: (!selectedStudentId || isCallingStudent) ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <PhoneCall size={14} /> 
          {waitingStudentsMap[selectedStudentId] ? 'Sertai Pelajar di Bilik' : 'Mulakan Panggilan'}
        </button>
      </div>
    ) : isProfileLoaded ? (
      <LiveKitRoomView 
        key={activeDynamicRoomName}
        roomName={activeDynamicRoomName} 
        userName={`${teacherName} (Guru Pentasmik)`} 
        onDisconnect={handleEndCall} 
      />
    ) : (
      <div style={{ background: '#0f172a', borderRadius: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', height: '230px', color: '#94a3b8' }}>
        <Loader2 className="animate-spin" size={24} />
      </div>
    )
  );

  return (
    <DashboardGuruLayout userName={teacherName} userRole="Ketua Pentasmik">
      <div style={{ maxWidth: '1320px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.7rem', paddingBottom: '2rem' }}>
        
        {/* PEMBERITAHUAN KEJAYAAN */}
        {successMsg && (
          <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#059669', padding: '0.6rem 0.9rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700, fontSize: '0.8rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} /> <span>{successMsg}</span>
            </div>
            <button type="button" onClick={() => setSuccessMsg('')} style={{ background: 'none', border: 'none', color: '#059669', cursor: 'pointer', padding: '2px' }}>
              <X size={15} />
            </button>
          </div>
        )}

        {/* NOTIFIKASI PELAJAR MENUNGGU */}
        {waitingStudent && !isCallActive && (
          <div className="waiting-banner-responsive">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
              <div style={{ background: '#10b981', borderRadius: '50%', width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0 }}>
                <BellRing size={17} />
              </div>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 800 }}>Pelajar Sedia di Bilik Menunggu!</div>
                <div style={{ fontSize: '0.75rem', color: '#d1fae5' }}>
                  <strong>{waitingStudent.name}</strong> sedang menunggu ({waitingStudent.time}).
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: 'auto' }} className="waiting-banner-actions">
              <button type="button" onClick={() => handleInviteStudent(waitingStudent.id)} disabled={isCallActive} style={{ flex: 1, background: '#ffffff', color: '#065f46', border: 'none', padding: '0.45rem 0.9rem', borderRadius: '8px', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
                <PhoneCall size={14} /> Mulakan Panggilan
              </button>
              <button type="button" onClick={handleDismissWaiting} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#ffffff', borderRadius: '6px', padding: '0.4rem', cursor: 'pointer', display: 'flex' }}>
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* BAR KAWALAN ATAS (BOLEH DILIPAT DI HP SEMASA LIVE) */}
        <div className="tasmik-top-control-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }} className="top-bar-header-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <span style={{ background: isCallActive ? '#ef4444' : '#475569', color: '#fff', fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.55rem', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {isCallActive && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }}></span>}
                {isCallActive ? 'LIVE' : 'STANDBY'}
              </span>

              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff' }}>
                  <span className="hide-xs-text">Bilik Tasmik: </span>
                  <span style={{ color: '#60a5fa' }}>{activeStudentName}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  {activeStudent?.matrik_or_id ? `Matrik: ${activeStudent.matrik_or_id}` : 'Sesi Tasmik Online'}
                </div>
              </div>
            </div>

            {/* Jam & Butang Lipat untuk HP */}
            <div className="mobile-collapse-trigger">
              <span style={{ background: '#020617', padding: '0.25rem 0.55rem', borderRadius: '6px', border: '1px solid #1e293b', fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, color: isCallActive ? '#10b981' : '#64748b' }}>
                {isCallActive ? formatTimer(callDuration) : '00:00'}
              </span>
              <button 
                type="button" 
                onClick={() => setIsMobileHeaderCollapsed(!isMobileHeaderCollapsed)}
                style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', borderRadius: '6px', padding: '0.3rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {isMobileHeaderCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
            </div>
          </div>

          <div className={`tasmik-top-action-group ${isMobileHeaderCollapsed ? 'collapsed-on-mobile' : ''}`}>
            {activeSession && (
              <span className="hide-xs-badge" style={{ fontSize: '0.72rem', background: '#334155', color: '#cbd5e1', padding: '0.3rem 0.6rem', borderRadius: '6px', fontWeight: 700, border: '1px solid #475569' }}>
                {activeSession.name}
              </span>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: isCallActive ? '#090d16' : '#1e293b', padding: '0.35rem 0.6rem', borderRadius: '8px', border: isCallActive ? '1px dashed #475569' : '1px solid #334155', flex: 1, minWidth: '200px' }}>
              {isCallActive ? <Lock size={14} color="#f59e0b" /> : <Users size={14} color="#94a3b8" />}
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={isCallActive || senaraiPelajar.length === 0}
                style={{ width: '100%', background: 'transparent', color: isCallActive ? '#94a3b8' : '#ffffff', border: 'none', fontSize: '0.8rem', fontWeight: 700, cursor: (isCallActive || senaraiPelajar.length === 0) ? 'not-allowed' : 'pointer', outline: 'none' }}
              >
                {senaraiPelajar.length === 0 ? (
                  <option value="" style={{ color: '#000' }}>Tiada Pelajar Sesi Aktif</option>
                ) : (
                  senaraiPelajar.map(p => {
                    const isWaiting = !!waitingStudentsMap[p.id];
                    return (
                      <option key={p.id} value={p.id} style={{ color: '#0f172a', background: '#fff' }}>
                        {isWaiting ? '🟢 [MENUNGGU] ' : ''}
                        {p.full_name} {p.matrik_or_id ? `(${p.matrik_or_id})` : ''}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <button type="button" onClick={() => handleInviteStudent()} disabled={isCallingStudent || !selectedStudentId || isCallActive} style={{ background: isCallActive ? '#059669' : '#0062ff', color: '#fff', border: 'none', padding: '0.5rem 0.9rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: (isCallingStudent || isCallActive || !selectedStudentId) ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', whiteSpace: 'nowrap' }}>
              <BellRing size={14} /> 
              {callStatus === 'connected' ? 'Pelajar Bersambung!' : isCallActive ? 'Panggilan Aktif' : 'Panggil Pelajar'}
            </button>

            <div className="desktop-timer-box" style={{ background: '#020617', padding: '0 0.75rem', borderRadius: '6px', border: '1px solid #1e293b', fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 700, color: isCallActive ? '#10b981' : '#64748b', alignItems: 'center', justifyContent: 'center', height: '36px' }}>
              {isCallActive ? formatTimer(callDuration) : '00:00'}
            </div>
          </div>
        </div>

        {/* BAR REKOD LALU RINGKAS */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.45rem 0.85rem', fontSize: '0.75rem', color: '#475569', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
          <div>
            <strong>Pelajar:</strong> {activeStudentName}{' '}
            {isCallActive ? (
              <span style={{ color: '#059669', fontWeight: 700 }}>(Live)</span>
            ) : waitingStudentsMap[selectedStudentId] ? (
              <span style={{ color: '#059669', fontWeight: 800 }}>(🟢 Menunggu)</span>
            ) : null}
          </div>
          <div>
            {rekodTerakhir ? (
              <span>Lalu: <strong>{rekodTerakhir.surah}</strong> • M/S: <strong>{rekodTerakhir.halaman && rekodTerakhir.halaman !== 'Penuh' ? rekodTerakhir.halaman : '-'}</strong> • <strong style={{ color: rekodTerakhir.is_pass === false ? '#dc2626' : '#059669' }}>{rekodTerakhir.gred}</strong></span>
            ) : (
              <span style={{ color: '#94a3b8' }}>Tiada rekod lalu.</span>
            )}
          </div>
        </div>

        {/* GRID UTAMA (RESPONSIF PENUH DESKTOP, TABLET & HP) */}
        <div className="tasmik-main-grid-layout">
          
          {/* KOLUM KIRI (VIDEO SENTIASA KELIHATAN DI HP JIKA PANGGILAN AKTIF) */}
          <div className="tasmik-panel-col">
            
            {/* KOTAK VIDEO: Kekal kelihatan di HP semasa Live walaupun tukar ke tab Mushaf! */}
            <div className={`video-sticky-box ${(!isCallActive && mobileTab === 'mushaf') ? 'hide-mobile' : ''}`}>
              {renderVideoBox()}
            </div>

            {/* BAR TAB PENUKAR KHAS SKRIN HP (< 768px) - Terletak tepat di bawah Video! */}
            <div className="tasmik-mobile-tab-bar">
              <button type="button" className={`tasmik-tab-btn ${mobileTab === 'mushaf' ? 'active' : ''}`} onClick={() => setMobileTab('mushaf')}>
                <BookOpen size={15} /> <span>Mushaf Al-Quran</span>
              </button>
              <button type="button" className={`tasmik-tab-btn ${mobileTab === 'panel' ? 'active' : ''}`} onClick={() => setMobileTab('panel')}>
                <ClipboardCheck size={15} /> <span> Pemarkahan</span>
                {recordedErrors.length > 0 && <span style={{ background: '#ef4444', color: '#fff', fontSize: '0.65rem', fontWeight: 800, padding: '1px 6px', borderRadius: '10px' }}>{recordedErrors.length}</span>}
              </button>
            </div>

            {/* PANEL BORANG PEMARKAHAN */}
            <div className={`grading-card-box ${mobileTab === 'panel' ? 'show-mobile' : 'hide-mobile'}`}>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                    Kesalahan Dikesan ({recordedErrors.length})
                  </span>
                  {recordedErrors.length > 0 && (
                    <span style={{ fontSize: '0.68rem', color: '#dc2626', fontWeight: 700 }}>
                      -{recordedErrors.length * 2} Markah
                    </span>
                  )}
                </div>
                <div style={{ maxHeight: '105px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {recordedErrors.length === 0 ? (
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', background: '#f8fafc', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px dashed #e2e8f0' }}>
                      Sorot kalimah atau sentuh nombor ayat ﴿١﴾ untuk menanda ralat.
                    </div>
                  ) : (
                    recordedErrors.map(err => (
                      <div key={err.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <div>
                          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#0062ff' }}>Ayat {err.ayahNum} • {err.type}</div>
                          <div style={{ fontFamily: '"Amiri Quran", serif', fontSize: '0.95rem', direction: 'rtl' }}>{err.selectedText}</div>
                        </div>
                        <button type="button" onClick={() => handleRemoveError(err.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }}><Trash2 size={14} /></button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <ClipboardCheck size={15} color="#0062ff" /> Markah & Keputusan <span style={{ fontWeight: 600, color: '#64748b', fontSize: '0.7rem' }}>(Min: {minMaqbul}%)</span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: isPass ? '#f0fdf4' : '#fef2f2', padding: '0.6rem 0.75rem', borderRadius: '10px', border: `1px solid ${isPass ? '#86efac' : '#fecaca'}` }}>
                  <div style={{ width: '74px', flexShrink: 0 }}>
                    <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, color: '#475569', marginBottom: '0.15rem' }}>Markah %</label>
                    <input 
                      type="number" 
                      min="0" max="100" 
                      value={score} 
                      onChange={(e) => setScore(Number(e.target.value))} 
                      style={{ width: '100%', padding: '0.35rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1rem', fontWeight: 800, color: '#0f172a', outline: 'none', background: '#ffffff', textAlign: 'center' }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, color: '#475569', marginBottom: '0.15rem' }}>Status Hafazan</label>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: isPass ? '#16a34a' : '#dc2626', display: 'flex', alignItems: 'center', gap: '0.35rem', lineHeight: 1.25 }}>
                      {isPass ? <CheckCircle2 size={16} style={{ flexShrink: 0 }} /> : <XCircle size={16} style={{ flexShrink: 0 }} />}
                      <span>{isPass ? 'LULUS' : 'GAGAL (Ulang)'}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: '0.4rem' }}>Gred Penilaian</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
                  <button 
                    type="button" 
                    onClick={() => setSelectedGrade('Mumtaz')} 
                    style={{ 
                      gridColumn: '1 / -1',
                      padding: '0.55rem', fontSize: '0.8rem', fontWeight: 700, borderRadius: '8px', 
                      border: selectedGrade === 'Mumtaz' ? 'none' : '1px solid #cbd5e1', 
                      background: selectedGrade === 'Mumtaz' ? '#10b981' : '#ffffff', 
                      color: selectedGrade === 'Mumtaz' ? '#ffffff' : '#475569', 
                      cursor: 'pointer'
                    }}>Mumtaz</button>

                  {['Jayyid Jiddan', 'Jayyid', 'Maqbul', 'Rasib'].map(g => (
                    <button 
                      key={g}
                      type="button" 
                      onClick={() => setSelectedGrade(g)} 
                      style={{ 
                        padding: '0.52rem 0.4rem', fontSize: '0.76rem', fontWeight: 700, borderRadius: '8px', 
                        border: selectedGrade === g ? 'none' : '1px solid #cbd5e1', 
                        background: selectedGrade === g ? (g === 'Rasib' ? '#ef4444' : '#10b981') : '#ffffff', 
                        color: selectedGrade === g ? '#ffffff' : '#475569', 
                        cursor: 'pointer'
                      }}>{g}</button>
                  ))}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: '0.3rem' }}>Ulasan Tambahan</span>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan ringkas untuk pelajar..." style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }} />
              </div>

              <button type="button" onClick={handleSubmitPenilaian} disabled={isSubmitting || !selectedStudentId} style={{ background: '#059669', color: '#fff', border: 'none', padding: '0.7rem', borderRadius: '10px', fontWeight: 700, fontSize: '0.85rem', cursor: (isSubmitting || !selectedStudentId) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', minHeight: '44px', boxShadow: '0 2px 6px rgba(5, 150, 105, 0.2)' }}>
                {isSubmitting ? <Loader2 size={16} className="spinIcon" /> : <Send size={16} />} Sahkan & Hantar Rekod
              </button>
            </div>
          </div>

          {/* KOLUM KANAN: PAPARAN MUSHAF */}
          <div className={`tasmik-mushaf-col ${mobileTab === 'mushaf' ? 'show-mobile' : 'hide-mobile'}`}>
            <div className="mushaf-header-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <BookOpen size={17} color="#0062ff" />
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Mushaf Penilaian</h3>
              </div>

              <div className="mushaf-filter-controls">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flex: 1, minWidth: '150px' }}>
                  <select value={selectedSurahId} onChange={handleSurahChange} style={{ width: '100%', padding: '0.42rem 0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 700, outline: 'none', background: '#f8fafc' }}>
                    {surahsList.map(s => <option key={s.number} value={s.number}>{s.number}. {s.englishName}</option>)}
                  </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', width: '105px', flexShrink: 0 }}>
                  <select value={selectedPage} onChange={(e) => setSelectedPage(Number(e.target.value))} disabled={isLoadingQuran} style={{ width: '100%', padding: '0.42rem 0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 700, outline: 'none', background: '#f8fafc' }}>
                    {availablePages.map(page => <option key={page} value={page}>M/S {page}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Panduan Sentuh Pantas untuk Pengguna HP/Tablet */}
            <div style={{ fontSize: '0.7rem', color: '#64748b', background: '#f8fafc', padding: '0.35rem 0.65rem', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>💡 Tip HP/Tab: Sentuh nombor ayat hijau <strong>﴿١﴾</strong> atau sorot teks untuk tanda ralat.</span>
              {recordedErrors.length > 0 && (
                <span style={{ color: '#dc2626', fontWeight: 800, whiteSpace: 'nowrap' }}>Markah: {score}%</span>
              )}
            </div>

            {isLoadingQuran ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '360px', color: '#94a3b8' }}>
                <Loader2 size={30} className="spinIcon" />
              </div>
            ) : (
              <div onMouseUp={handleMouseUpTextSelection} onTouchEnd={handleMouseUpTextSelection} className="quran-reading-paper">
                {displayAyahs.length > 0 && displayAyahs[0]?.numberInSurah === 1 && selectedSurahId !== 1 && selectedSurahId !== 9 && (
                  <div className="bismillah-title">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
                )}

                <div className="quran-text-flow">
                  {displayAyahs.map((ayah) => {
                    const hasQuickErr = recordedErrors.some(e => e.ayahNum === ayah.numberInSurah);
                    return (
                      <React.Fragment key={ayah.number}>
                        <span data-ayah={ayah.numberInSurah} dangerouslySetInnerHTML={{ __html: formatAyahText(ayah.text, ayah.numberInSurah) }} style={{ cursor: 'text' }} />
                        <button
                          type="button"
                          onClick={() => handleQuickTapAyah(ayah.numberInSurah)}
                          title={`Tanda ralat pada Ayat ${ayah.numberInSurah}`}
                          style={{
                            background: hasQuickErr ? '#fee2e2' : 'transparent',
                            color: hasQuickErr ? '#dc2626' : '#059669',
                            border: hasQuickErr ? '1px solid #fca5a5' : 'none',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            margin: '0 3px',
                            padding: '0 4px',
                            fontSize: '1.15rem',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                        >
                          ﴿{ayah.numberInSurah}﴾
                        </button>{' '}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

        </div>

        {/* MODAL POP-UP PILIH RALAT */}
        {activeAyahForError && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '1rem' }}>
            <div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '390px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>Tanda Ralat - Ayat {activeAyahForError}</h4>
                <button type="button" onClick={() => setActiveAyahForError(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', cursor: 'pointer', padding: '0.35rem', display: 'flex' }}><X size={18} /></button>
              </div>

              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Sasaran Ralat</span>
                <div style={{ fontFamily: '"Amiri Quran", serif', fontSize: '1.4rem', direction: 'rtl', marginTop: '0.2rem' }}>{highlightedText}</div>
              </div>

              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>Pilih jenis ralat bacaan (Ditolak 2 Markah):</span>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <button type="button" onClick={() => handleAddError('Tajwid / Dengung')} style={{ padding: '0.75rem', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', minHeight: '46px' }}>🔤 Tajwid</button>
                <button type="button" onClick={() => handleAddError('Kelancaran Sangkut')} style={{ padding: '0.75rem', background: '#fffbeb', border: '1px solid #fde68a', color: '#b45309', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', minHeight: '46px' }}>⏸️ Sangkut</button>
                <button type="button" onClick={() => handleAddError('Salah Baris')} style={{ padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', minHeight: '46px' }}>✏️ Baris</button>
                <button type="button" onClick={() => handleAddError('Makhraj Huruf')} style={{ padding: '0.75rem', background: '#f5f3ff', border: '1px solid #ddd6fe', color: '#6d28d9', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', minHeight: '46px' }}>🗣️ Makhraj</button>
              </div>
            </div>
          </div>
        )}

      </div>

      <style jsx global>{`
        .spinIcon { animation: spin 1s linear infinite; }
        @keyframes spin { 100% { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }

        .waiting-banner-responsive {
          background: linear-gradient(135deg, #064e3b 0%, #047857 100%);
          border: 1px solid #10b981;
          color: #ffffff;
          padding: 0.75rem 1.15rem;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);
          animation: fadeIn 0.3s ease;
        }

        .tasmik-top-control-card { background: #0f172a; color: #ffffff; border-radius: 12px; padding: 0.7rem 1.15rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.08); }
        .top-bar-header-row { width: auto !important; }
        .mobile-collapse-trigger { display: none; align-items: center; gap: 0.4rem; }
        .desktop-timer-box { display: flex; }
        .tasmik-top-action-group { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }

        .tasmik-mobile-tab-bar { display: none; }
        .tasmik-main-grid-layout { display: grid; grid-template-columns: 330px 1fr; gap: 1rem; align-items: start; }
        .tasmik-panel-col { display: flex; flex-direction: column; gap: 0.85rem; }
        .grading-card-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 1rem; display: flex; flex-direction: column; gap: 0.85rem; box-shadow: 0 2px 6px rgba(0,0,0,0.02); }

        .tasmik-mushaf-col { background: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; padding: 1.15rem; display: flex; flex-direction: column; gap: 0.75rem; box-shadow: 0 2px 6px rgba(0,0,0,0.02); }
        .mushaf-header-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.7rem; }
        .mushaf-filter-controls { display: flex; gap: 0.5rem; align-items: center; flex: 1; justify-content: flex-end; max-width: 450px; }

        .quran-reading-paper { background: #fffdfa; border: 1px solid #f1e9d2; border-radius: 12px; padding: 1.5rem 1.25rem; min-height: 460px; position: relative; }
        .bismillah-title { font-family: 'Amiri Quran', serif; font-size: 1.55rem; text-align: center; margin-bottom: 1.15rem; color: #0f172a; }
        .quran-text-flow { direction: rtl; text-align: justify; line-height: 2.35; font-size: clamp(1.28rem, 3.8vw, 1.52rem); font-family: 'Amiri Quran', 'Traditional Arabic', serif; color: #0f172a; }

        /* ==============================================================
           MOD TABLET (iPad / Tab: 768px - 1024px)
           Kekalkan 2 kolum bersebelahan supaya Guru nampak Video + Mushaf
           ============================================================== */
        @media (min-width: 768px) and (max-width: 1024px) {
          .tasmik-main-grid-layout { grid-template-columns: 285px 1fr; gap: 0.85rem; }
          .top-bar-header-row { width: 100% !important; }
          .tasmik-top-action-group { width: 100%; }
          .quran-reading-paper { padding: 1.25rem 1rem; }
        }

        /* ==============================================================
           MOD TELEFON PINTAR (HP: < 767px)
           Video lekat di atas + Tab Tukar Mushaf/Markah di bawahnya
           ============================================================== */
        @media (max-width: 767px) {
          .waiting-banner-responsive { flex-direction: column; align-items: stretch; padding: 0.85rem; }
          .waiting-banner-actions { width: 100% !important; }

          .tasmik-top-control-card { flex-direction: column; align-items: stretch; padding: 0.75rem 0.9rem; gap: 0.65rem; }
          .top-bar-header-row { width: 100% !important; }
          .mobile-collapse-trigger { display: flex; }
          .desktop-timer-box, .hide-xs-badge, .hide-xs-text { display: none !important; }

          .tasmik-top-action-group { flex-direction: column; align-items: stretch; gap: 0.5rem; width: 100%; }
          .tasmik-top-action-group.collapsed-on-mobile { display: none !important; }
          .tasmik-top-action-group > div, .tasmik-top-action-group > button { width: 100% !important; }

          .tasmik-main-grid-layout { grid-template-columns: 1fr !important; gap: 0.65rem; }
          .tasmik-panel-col { gap: 0.65rem; }

          /* Kotak Video melekat (sticky) supaya wajah pelajar kekal kelihatan semasa skrol Mushaf di HP */
          .video-sticky-box {
            position: sticky;
            top: 66px;
            z-index: 30;
            box-shadow: 0 6px 16px rgba(15, 23, 42, 0.18);
            border-radius: 14px;
          }

          .tasmik-mobile-tab-bar {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 0.4rem;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            padding: 0.3rem;
            border-radius: 10px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.03);
          }
          .tasmik-tab-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 0.55rem 0.4rem;
            font-size: 0.8rem;
            font-weight: 700;
            border-radius: 8px;
            border: none;
            cursor: pointer;
            background: transparent;
            color: #64748b;
          }
          .tasmik-tab-btn.active { background: #0062ff; color: #ffffff; }

          .hide-mobile { display: none !important; }
          .show-mobile { display: flex !important; }

          .mushaf-header-bar { flex-direction: column; align-items: stretch; }
          .mushaf-filter-controls { max-width: 100%; width: 100%; }
          .tasmik-mushaf-col { padding: 0.85rem; }
          .quran-reading-paper { padding: 1.1rem 0.8rem; min-height: 360px; }
          .bismillah-title { font-size: 1.3rem; }
          .quran-text-flow { line-height: 2.25; font-size: 1.32rem; }
        }
      `}</style>
    </DashboardGuruLayout>
  );
}