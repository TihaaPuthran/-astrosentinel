import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Stars } from '@react-three/drei';
import { InteractiveSphere } from './components/InteractiveSphere';
import { SatelliteSystem } from './components/SatelliteSystem';
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton, useUser, useClerk } from '@clerk/clerk-react';
import { ArrowUpRight, ChevronDown, Shield } from 'lucide-react';
import { motion } from 'framer-motion';

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

function LandingPage() {
  const [isHoveringSphere, setIsHoveringSphere] = useState(false);
  const { openSignIn, openSignUp } = useClerk();

  // Simulated live telemetry data
  const [solarWind, setSolarWind] = useState(412);
  const [kpIndex, setKpIndex] = useState(2.3);

  useEffect(() => {
    const interval = setInterval(() => {
      setSolarWind(prev => Math.max(300, Math.floor(prev + (Math.random() * 10 - 4.5))));
      setKpIndex(prev => {
        let next = prev + (Math.random() * 0.4 - 0.2);
        return Math.max(0, Math.min(9, next));
      });
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const handleDashboardEntry = () => {
    window.location.href = '/dashboard';
  };

  return (
    <div className="min-h-screen font-sans relative overflow-hidden text-white" style={{ background: 'radial-gradient(circle at 50% -20%, #1a1f35 0%, #080b13 60%, #05070a 100%)' }}>

      {/* Decorative tiny stars */}
      <div
        className="absolute inset-0 z-[-1] opacity-60"
        style={{
          backgroundImage: "url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyIiBjeT0iMiIgcj0iMC41IiBmaWxsPSIjZmZmZmZmIi8+PHNpcmNsZSBjeD0iMTUwIiBjeT0iMTAwIiByPSIwLjUiIGZpbGw9IiNmZmZmZmYiLz48Y2lyY2xlIGN4PSI4MCIgY3k9IjE4MCIgcj0iMC41IiBmaWxsPSIjZmZmZmZmIi8+PC9zdmc+')",
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 100%)"
        }}
      ></div>

      {/* Navigation */}
      <nav className="relative z-50 flex justify-between items-center px-8 lg:px-16 py-8 max-w-[1600px] mx-auto">
        <div className="flex items-center gap-2">
          {/* ASTROSENTINEL Logo Mark */}
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Outer orbital ring */}
            <circle cx="16" cy="16" r="14.5" stroke="url(#asg1)" strokeWidth="1.5" strokeDasharray="4 2" />
            {/* Inner ring */}
            <circle cx="16" cy="16" r="9" stroke="url(#asg2)" strokeWidth="1.2" />
            {/* Sentinel eye — ellipse */}
            <ellipse cx="16" cy="16" rx="4.5" ry="3" fill="url(#asg3)" />
            {/* Pupil */}
            <circle cx="16" cy="16" r="1.5" fill="#0a0f1e" />
            {/* Top antenna spike */}
            <line x1="16" y1="7" x2="16" y2="2" stroke="url(#asg2)" strokeWidth="1.5" strokeLinecap="round" />
            {/* Crosshair ticks */}
            <line x1="6" y1="16" x2="3" y2="16" stroke="url(#asg1)" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="26" y1="16" x2="29" y2="16" stroke="url(#asg1)" strokeWidth="1.2" strokeLinecap="round" />
            <defs>
              <linearGradient id="asg1" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#7c3aed" /><stop offset="1" stopColor="#00e5ff" />
              </linearGradient>
              <linearGradient id="asg2" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00e5ff" /><stop offset="1" stopColor="#7c3aed" />
              </linearGradient>
              <radialGradient id="asg3" cx="50%" cy="50%" r="50%">
                <stop stopColor="#00e5ff" /><stop offset="1" stopColor="#7c3aed" />
              </radialGradient>
            </defs>
          </svg>
          <span className="text-xl font-bold tracking-widest" style={{ background: 'linear-gradient(135deg,#00e5ff,#7c3aed)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>ASTROSENTINEL</span>
        </div>

        {/* Middle Navigation removed for clean, focused layout */}

        <div className="flex items-center gap-6">
          <SignedOut>
            <button onClick={() => openSignIn()} className="text-[13px] font-medium hover:text-white transition-colors text-gray-300">
              Login
            </button>
            <button onClick={() => openSignUp()} className="bg-[#4b6bfb] hover:bg-[#3b5beb] text-white px-7 py-2.5 rounded-full text-[13px] font-medium transition-colors shadow-lg shadow-[#4b6bfb]/30">
              Sign up
            </button>
          </SignedOut>
          <SignedIn>
            <button onClick={handleDashboardEntry} className="text-[13px] font-medium hover:text-white transition-colors text-gray-300 mr-4">
              Dashboard
            </button>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative z-20 flex flex-col items-center justify-center pt-16 px-4 text-center pointer-events-none">
        <motion.h1
          className="text-[64px] leading-[1.1] font-semibold tracking-tight mb-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          Space Intelligence <br />
          Platform ASTROSENTINEL
        </motion.h1>

        <motion.p
          className="text-[#8c93a8] max-w-sm text-[14px] leading-relaxed mb-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        >
          Real-time solar intelligence, geomagnetic monitoring, <br /> and satellite safety — powered by NASA DONKI & ASTROSENTINEL AI.
        </motion.p>
      </main>

      {/* Center Sign Up & Trade Button */}
      <div className="absolute left-1/2 -translate-x-1/2 top-[44%] lg:top-[46%] z-30">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
        >
          <SignedOut>
            <button onClick={() => openSignUp()} className="bg-white text-black px-7 py-3 rounded-full text-[14px] font-semibold hover:scale-105 transition-transform shadow-[0_0_40px_rgba(255,255,255,0.15)]">
              Access Telemetry Hub
            </button>
          </SignedOut>
          <SignedIn>
            <button onClick={handleDashboardEntry} className="bg-white text-black px-7 py-3 rounded-full text-[14px] font-semibold hover:scale-105 transition-transform shadow-[0_0_40px_rgba(255,255,255,0.15)]">
              Enter Dashboard
            </button>
          </SignedIn>
        </motion.div>
      </div>

      {/* 3D Sphere Container */}
      <div
        className="absolute inset-0 w-full h-full z-0 cursor-move"
        onMouseEnter={() => setIsHoveringSphere(true)}
        onMouseLeave={() => setIsHoveringSphere(false)}
      >
        <Canvas camera={{ position: [0, 0, 4.5], fov: 50 }} dpr={[1, 1.5]} performance={{ min: 0.5 }}>
          <ambientLight intensity={0.5} />
          <Stars radius={100} depth={50} count={1000} factor={4} saturation={0} fade speed={1} />
          <InteractiveSphere isHovering={isHoveringSphere} />
          <SatelliteSystem />
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            enableDamping={true}
            dampingFactor={0.05}
            rotateSpeed={0.5}
            autoRotate
            autoRotateSpeed={0.4}
          />
        </Canvas>
      </div>

      {/* Floating Cards */}
      <div className="absolute top-[52%] left-[10%] lg:left-[22%] 2xl:left-[28%] z-20 hidden md:block">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.8, duration: 0.8 }}
          className="bg-[#0f1322]/60 backdrop-blur-md border border-white/5 p-5 rounded-2xl shadow-2xl w-[220px]"
        >
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] text-[#8c93a8] tracking-wide">Live Telemetry</span>
            <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
              <ArrowUpRight className="w-3 h-3 text-white" />
            </div>
          </div>

          <div className="flex items-end justify-between">
            <div className="text-[14px] font-medium leading-tight text-[#4b6bfb] mb-1">
              Solar Wind <br /> Speed
            </div>
          </div>
          <div className="text-[28px] font-semibold mt-2">
            {solarWind} <span className="text-[12px] text-[#8c93a8] font-normal">km/s</span>
          </div>
        </motion.div>
      </div>

      <div className="absolute top-[68%] right-[10%] lg:right-[22%] 2xl:right-[28%] z-20 hidden md:block">
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1, duration: 0.8 }}
          className="bg-[#0f1322]/60 backdrop-blur-md border border-white/5 p-5 rounded-2xl shadow-2xl w-[200px]"
        >
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] text-[#8c93a8] tracking-wide">Geomagnetic Activity</span>
            <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
              <ArrowUpRight className="w-3 h-3 text-white" />
            </div>
          </div>

          <div className="text-[14px] font-medium leading-tight text-[#f472b6] mb-2">
            Estimated <br /> Kp Index
          </div>

          <div className="text-[32px] font-semibold mb-2 leading-none">
            {kpIndex.toFixed(1)}
          </div>

          <div className="w-full h-[3px] rounded-full overflow-hidden bg-white/10">
            <motion.div
              className="h-full bg-gradient-to-r from-[#f472b6] to-[#818cf8]"
              animate={{ width: `${(kpIndex / 9) * 100}%` }}
              transition={{ duration: 1 }}
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function AppWrapper() {
  if (!clerkPubKey) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white p-8">
        <div className="bg-gray-900 p-8 rounded-xl border border-red-500/30 max-w-lg text-center">
          <Shield className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-4">Missing Clerk Key</h2>
          <p className="text-gray-400 mb-4">Please add a VITE_CLERK_PUBLISHABLE_KEY to your .env file to enable authentication.</p>
        </div>
      </div>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkPubKey}>
      <LandingPage />
    </ClerkProvider>
  );
}
