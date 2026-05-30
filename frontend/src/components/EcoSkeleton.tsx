import React from 'react';

// Card Skeleton
export const SkeletonCard: React.FC<{ height?: number | string }> = ({ height = 120 }) => {
  return (
    <div
      style={{
        padding: '20px',
        height: typeof height === 'number' ? `${height}px` : height,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
      }}
    >
      <div>
        <div className="glass-shimmer" style={{ width: '50%', height: '14px', borderRadius: '4px', marginBottom: '16px' }} />
        <div className="glass-shimmer" style={{ width: '75%', height: '28px', borderRadius: '6px', marginBottom: '12px' }} />
      </div>
      <div className="glass-shimmer" style={{ width: '90%', height: '14px', borderRadius: '4px' }} />
    </div>
  );
};

// Table Skeleton
export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div style={{ width: '100%', padding: '8px' }}>
      {/* Table Header Shimmer */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-shimmer" style={{ flex: 1, height: '24px', borderRadius: '4px' }} />
        ))}
      </div>
      {/* Table Body Rows Shimmer */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} style={{ display: 'flex', gap: '12px', marginBottom: '12px', opacity: 1 - rowIndex * 0.15 }}>
          {Array.from({ length: 4 }).map((_, colIndex) => (
            <div
              key={colIndex}
              className="glass-shimmer"
              style={{
                flex: 1,
                height: '20px',
                borderRadius: '4px',
                // Add some random widths to make it look like real text
                width: colIndex === 0 ? '60%' : colIndex === 1 ? '80%' : '50%',
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

// Chart Skeleton
export const SkeletonChart: React.FC<{ height?: number | string }> = ({ height = 300 }) => {
  return (
    <div
      style={{
        padding: '24px',
        height: typeof height === 'number' ? `${height}px` : height,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div className="glass-shimmer" style={{ width: '30%', height: '18px', borderRadius: '4px' }} />
        <div className="glass-shimmer" style={{ width: '15%', height: '14px', borderRadius: '4px' }} />
      </div>
      {/* Simulation of Chart Bars */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flex: 1, gap: '16px', marginBottom: '16px' }}>
        {[40, 70, 50, 90, 60, 80, 45, 85, 30, 95, 65, 75].map((h, i) => (
          <div
            key={i}
            className="glass-shimmer"
            style={{
              flex: 1,
              height: `${h}%`,
              borderRadius: '4px 4px 0 0',
              opacity: 0.3 + (h / 100) * 0.7,
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(226, 232, 240, 0.3)', paddingTop: '12px' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="glass-shimmer" style={{ width: '10%', height: '12px', borderRadius: '3px' }} />
        ))}
      </div>
    </div>
  );
};

const EcoSkeleton = {
  Card: SkeletonCard,
  Table: SkeletonTable,
  Chart: SkeletonChart,
};

export default EcoSkeleton;
