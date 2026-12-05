'use client';

import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  ParticipantTile,
  useTracks,
  useParticipants,
  useLocalParticipant,
  useRoomContext,
} from '@livekit/components-react';
import '@livekit/components-styles';
import { Track } from 'livekit-client';
import { Loader2, Mic, MicOff, Video, VideoOff, PhoneOff, Users } from 'lucide-react';

interface LiveKitRoomViewProps {
  roomName: string;
  userName: string;
  onDisconnect?: () => void;
}

class LiveKitErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn("LiveKit warning intercepted:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', background: '#0f172a', height: '230px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
          <span>Menyelaraskan video bilik tasmik...</span>
        </div>
      );
    }
    return this.props.children;
  }
}

function CompactTasmikControls() {
  const { isMicrophoneEnabled, isCameraEnabled, localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const room = useRoomContext();

  const toggleMic = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      } catch {
        alert('Gagal mengakses mikrofon. Sila semak kebenaran pelayar.');
      }
    }
  };

  const toggleCam = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setCameraEnabled(!isCameraEnabled);
      } catch {
        alert('Gagal mengakses kamera.');
      }
    }
  };

  const handleLeave = () => {
    if (room) room.disconnect();
  };

  return (
    <div style={{
      background: '#0f172a',
      padding: '0 0.75rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTop: '1px solid #1e293b',
      height: '42px',
      minHeight: '42px',
      maxHeight: '42px',
      flexShrink: 0
    }}>
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '0.7rem',
        fontWeight: 700,
        color: participants.length > 1 ? '#10b981' : '#94a3b8',
        background: '#1e293b',
        padding: '0.2rem 0.55rem',
        borderRadius: '20px'
      }}>
        <span style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          background: participants.length > 1 ? '#10b981' : '#f59e0b'
        }} />
        <Users size={12} />
        <span>{participants.length} Aktif</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <button
          type="button"
          onClick={toggleMic}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: isMicrophoneEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isMicrophoneEnabled ? 'Matikan Mikrofon' : 'Hidupkan Mikrofon'}
        >
          {isMicrophoneEnabled ? <Mic size={14} /> : <MicOff size={14} />}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: isCameraEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isCameraEnabled ? 'Matikan Kamera' : 'Hidupkan Kamera'}
        >
          {isCameraEnabled ? <Video size={14} /> : <VideoOff size={14} />}
        </button>

        <button
          type="button"
          onClick={handleLeave}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title="Tamatkan Panggilan"
        >
          <PhoneOff size={14} />
        </button>
      </div>
    </div>
  );
}

function TasmikConference() {
  const cameraTracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  const remoteTrack = cameraTracks.find(t => !t.participant.isLocal);
  const localTrack = cameraTracks.find(t => t.participant.isLocal);
  const mainTrack = remoteTrack || localTrack;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '230px',
      maxHeight: '230px',
      background: '#0f172a',
      borderRadius: '14px',
      overflow: 'hidden',
      border: '1px solid #1e293b'
    }}>
      <div style={{
        position: 'relative',
        width: '100%',
        height: '188px',
        minHeight: '188px',
        maxHeight: '188px',
        padding: '6px 6px 4px 6px',
        background: '#0f172a',
        boxSizing: 'border-box'
      }}>
        {!mainTrack ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            background: '#020617',
            borderRadius: '10px',
            color: '#94a3b8',
            fontSize: '0.78rem'
          }}>
            <Loader2 className="animate-spin" size={22} color="#3b82f6" style={{ marginBottom: '0.35rem' }} />
            <span>Menyambungkan kamera...</span>
          </div>
        ) : (
          <div style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: '10px',
            overflow: 'hidden',
            background: '#020617',
            border: remoteTrack ? '1.5px solid #10b981' : '1px solid #334155'
          }}>
            <ParticipantTile
              key={`${mainTrack.participant.identity}_${mainTrack.source}`}
              trackRef={mainTrack}
              style={{ width: '100%', height: '100%' }}
            />

            {remoteTrack && localTrack && (
              <div style={{
                position: 'absolute',
                bottom: '8px',
                right: '8px',
                width: '88px',
                height: '64px',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '1.5px solid rgba(255,255,255,0.9)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                zIndex: 10,
                background: '#0f172a'
              }}>
                <ParticipantTile
                  key={`${localTrack.participant.identity}_${localTrack.source}_pip`}
                  trackRef={localTrack}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
            )}

            {!remoteTrack && (
              <div style={{
                position: 'absolute',
                top: '8px',
                left: '8px',
                background: 'rgba(15, 23, 42, 0.78)',
                backdropFilter: 'blur(4px)',
                color: '#38bdf8',
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: '20px',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                zIndex: 5
              }}>
                <Loader2 className="animate-spin" size={10} />
                <span>Menunggu video pelajar...</span>
              </div>
            )}
          </div>
        )}
      </div>

      <RoomAudioRenderer />
      <CompactTasmikControls />
    </div>
  );
}

export default function LiveKitRoomView({ roomName, userName, onDisconnect }: LiveKitRoomViewProps) {
  const [token, setToken] = useState<string>('');
  const [isLoadingToken, setIsLoadingToken] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    let isCancelled = false;
    if (!roomName || !userName) return;

    const fetchTokenSafely = async () => {
      setIsLoadingToken(true);
      setErrorMsg('');

      const endpoints = ['/api/get-participant-token', '/api/livekit', '/api/token'];
      let validToken = '';

      for (const ep of endpoints) {
        try {
          const resp = await fetch(`${ep}?room=${encodeURIComponent(roomName)}&username=${encodeURIComponent(userName)}`);
          if (!resp.ok) continue;

          const rawText = await resp.text();
          if (rawText.trim().startsWith('{')) {
            const data = JSON.parse(rawText);
            if (data.token) {
              validToken = data.token;
              break;
            }
          }
        } catch {
          // Teruskan carian
        }
      }

      if (isCancelled) return;

      if (validToken) {
        setToken(validToken);
      } else {
        setErrorMsg('Gagal memulakan bilik video.');
      }
      setIsLoadingToken(false);
    };

    fetchTokenSafely();
    return () => { isCancelled = true; };
  }, [roomName, userName]);

  const handleDisconnect = () => {
    setToken('');
    if (onDisconnect) onDisconnect();
  };

  if (isLoadingToken) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '230px',
        maxHeight: '230px',
        background: '#0f172a',
        borderRadius: '14px',
        color: '#94a3b8'
      }}>
        <Loader2 className="animate-spin" size={22} color="#3b82f6" style={{ marginBottom: '0.4rem' }} />
        <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>Menyediakan bilik video...</span>
      </div>
    );
  }

  if (errorMsg || !token) {
    return (
      <div style={{
        padding: '1rem',
        textAlign: 'center',
        background: '#0f172a',
        borderRadius: '14px',
        color: '#f87171',
        height: '230px',
        maxHeight: '230px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '0.8rem' }}>{errorMsg || 'Token bilik tidak sah.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: '0.65rem',
            padding: '0.35rem 0.85rem',
            borderRadius: '6px',
            border: 'none',
            background: '#0062ff',
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.75rem'
          }}
        >
          Muat Semula
        </button>
      </div>
    );
  }

  const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

  return (
    <LiveKitErrorBoundary>
      <div className="tasmik-lk-wrapper">
        <LiveKitRoom
          video={true}
          audio={true}
          token={token}
          serverUrl={livekitUrl}
          data-lk-theme="default"
          onDisconnected={handleDisconnect}
        >
          <TasmikConference />
        </LiveKitRoom>
      </div>

      {/* PAKSA LIVEKIT CONTAINER SUPAYA TIDAK MEMANJANG MELEBIHI 230PX */}
      <style jsx global>{`
        .tasmik-lk-wrapper,
        .tasmik-lk-wrapper > div,
        .tasmik-lk-wrapper .lk-room-container {
          height: 230px !important;
          min-height: 230px !important;
          max-height: 230px !important;
          background: transparent !important;
          overflow: hidden !important;
          border-radius: 14px !important;
        }
        .tasmik-lk-wrapper .lk-participant-metadata {
          padding: 2px 6px !important;
          font-size: 0.65rem !important;
          bottom: 4px !important;
          left: 4px !important;
        }
        .tasmik-lk-wrapper .lk-participant-name {
          font-size: 0.65rem !important;
          max-width: 140px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .tasmik-lk-wrapper .lk-participant-tile video {
          object-fit: cover !important;
        }
      `}</style>
    </LiveKitErrorBoundary>
  );
}