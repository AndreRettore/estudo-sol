import React from 'react';

export interface LoaderProps {
  visible: boolean;
  subtitle: string;
}

export const Loader: React.FC<LoaderProps> = ({ visible, subtitle }) => {
  return (
    <div id="loader" className={visible ? undefined : 'hidden'} aria-hidden={!visible}>
      <div className="spinner" />
      <div style={{ fontWeight: 600, fontSize: 14, color: '#f8fafc' }}>
        Carregando Estudo Solar 3D...
      </div>
      <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{subtitle}</div>
    </div>
  );
};
