import React from 'react';

interface EcoEmptyProps {
  description?: string;
}

const EcoEmpty: React.FC<EcoEmptyProps> = ({ description = '暂无数据' }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        textAlign: 'center',
      }}
      className="animate-fade-in"
    >
      {/* Premium Glassmorphic Eco-Tech Empty State SVG */}
      <svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          filter: 'drop-shadow(0 8px 16px rgba(16, 185, 129, 0.08))',
          marginBottom: '16px',
        }}
      >
        {/* Decorative Grid Lines */}
        <line x1="10" y1="60" x2="110" y2="60" stroke="rgba(226, 232, 240, 0.4)" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="60" y1="10" x2="60" y2="110" stroke="rgba(226, 232, 240, 0.4)" strokeWidth="1" strokeDasharray="4 4" />
        
        {/* Glow Background Circle */}
        <circle cx="60" cy="60" r="40" fill="url(#glowGradient)" opacity="0.15" />
        
        {/* Main Glassmorphic Outer Circle */}
        <circle
          cx="60"
          cy="60"
          r="30"
          fill="rgba(255, 255, 255, 0.4)"
          stroke="url(#borderGradient)"
          strokeWidth="1.5"
          style={{ backdropFilter: 'blur(4px)' }}
        />

        {/* Floating Tech Dots */}
        <circle cx="35" cy="40" r="3" fill="#10B981" opacity="0.6" />
        <circle cx="85" cy="80" r="4" fill="#3B82F6" opacity="0.6" />
        <circle cx="80" cy="35" r="2" fill="#10B981" opacity="0.4" />
        
        {/* Connection Lines */}
        <path d="M 60 72 L 60 60 L 72 52 M 60 60 L 48 52" stroke="url(#lineGradient)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
        
        {/* Leaf Node (representing Eco Carbon) */}
        <path
          d="M 60 45 C 57 40, 57 32, 60 28 C 63 32, 63 40, 60 45 Z"
          fill="url(#emeraldGradient)"
          style={{ transformOrigin: '60px 45px' }}
        />
        <path d="M 60 28 L 60 45" stroke="#ffffff" strokeWidth="0.8" opacity="0.5" />

        {/* Data Points (representing Carbon Tech Nodes) */}
        <circle cx="72" cy="52" r="5" fill="url(#blueGradient)" />
        <circle cx="48" cy="52" r="5" fill="url(#emeraldGradient)" />
        
        {/* Center Indicator */}
        <circle cx="60" cy="60" r="3" fill="#ffffff" />
        
        {/* Definitions for Gradients */}
        <defs>
          <radialGradient id="glowGradient" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" transform="translate(60 60) rotate(90) scale(40)">
            <stop stopColor="#10B981" />
            <stop offset="1" stopColor="#3B82F6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="borderGradient" x1="30" y1="30" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop stopColor="rgba(16, 185, 129, 0.4)" />
            <stop offset="0.5" stopColor="rgba(255, 255, 255, 0.1)" />
            <stop offset="1" stopColor="rgba(59, 130, 246, 0.4)" />
          </linearGradient>
          <linearGradient id="lineGradient" x1="48" y1="52" x2="72" y2="52" gradientUnits="userSpaceOnUse">
            <stop stopColor="#10B981" />
            <stop offset="1" stopColor="#3B82F6" />
          </linearGradient>
          <linearGradient id="emeraldGradient" x1="48" y1="47" x2="48" y2="57" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34D399" />
            <stop offset="1" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="blueGradient" x1="72" y1="47" x2="72" y2="57" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
        </defs>
      </svg>
      
      {/* Description Text */}
      <span
        style={{
          color: '#64748B',
          fontSize: '14px',
          fontWeight: 500,
          fontFamily: "'Inter', sans-serif",
          letterSpacing: '0.02em',
        }}
      >
        {description}
      </span>
    </div>
  );
};

export default EcoEmpty;
