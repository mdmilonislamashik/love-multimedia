import React from 'react';
import ProjectShowcase from '../ProjectShowcase';

export default function PremiumProjects() {
  return (
    <section style={{ width: '100%', minHeight: '70vh', padding: '18px 0 36px', color: '#fff' }}>
      <header style={{ textAlign: 'center', margin: '0 auto 24px', maxWidth: 760 }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>✨</div>
        <h1 style={{ fontSize: 'clamp(25px, 5vw, 38px)', margin: '0 0 10px', color: '#d9b8ff' }}>ULM Premium Projects</h1>
        <p style={{ color: '#c5d2e8', margin: 0 }}>Explore premium creative services and projects.</p>
      </header>
      <ProjectShowcase />
    </section>
  );
}
