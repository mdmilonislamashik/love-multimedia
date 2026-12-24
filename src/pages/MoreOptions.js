import React from 'react';
import { Link } from 'react-router-dom';

const options = [
  { title: 'About', description: 'ওয়েবসাইট ও পরিচিতি সম্পর্কে জানুন।', path: '/about', color: '#6f42c1', icon: 'ℹ️' },
  { title: 'Services', description: 'আমার সেবাগুলো দেখুন।', path: '/services', color: '#007bff', icon: '🛠️' },
  { title: 'My Projects', description: 'আমার কাজ ও প্রজেক্টগুলো দেখুন।', path: '/projects', color: '#28a745', icon: '📁' },
  { title: 'Multimedia', description: 'মাল্টিমিডিয়া কনটেন্ট দেখুন।', path: '/multimedia', color: '#fd7e14', icon: '🎬' },
  { title: 'World Film', description: 'ওয়ার্ল্ড ফিল্ম বিভাগে প্রবেশ করুন।', path: '/world-film', color: '#ff3c3c', icon: '🎥' },
  { title: 'Contact', description: 'যোগাযোগ ও বার্তা পাঠান।', path: '/contact', color: '#17a2b8', icon: '✉️' },
];

export default function MoreOptions() {
  return (
    <section style={{ width: '100%', maxWidth: 900, margin: '0 auto', padding: '18px 0 36px', color: '#fff' }}>
      <header style={{ textAlign: 'center', marginBottom: 28 }}>
        <h1 style={{ fontSize: 'clamp(26px, 5vw, 38px)', marginBottom: 8 }}>MORE OPTIONS</h1>
        <p style={{ color: '#b8c9e5' }}>অন্যান্য সব বিভাগ এখানে একসাথে পাবেন।</p>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 18 }}>
        {options.map(option => (
          <Link key={option.path} to={option.path} style={{ textDecoration: 'none', color: '#fff' }}>
            <article style={{ minHeight: 150, height: '100%', boxSizing: 'border-box', padding: 22, borderRadius: 18, border: `1px solid ${option.color}88`, background: 'linear-gradient(145deg, rgba(23,43,83,.96), rgba(35,29,75,.96))', boxShadow: '0 14px 32px rgba(0,0,0,.28)', transition: 'transform .2s ease' }}>
              <div style={{ fontSize: 30, marginBottom: 12 }}>{option.icon}</div>
              <h2 style={{ fontSize: 20, margin: '0 0 8px', color: option.color }}>{option.title}</h2>
              <p style={{ color: '#c5d2e8', fontSize: 14, lineHeight: 1.6, margin: 0 }}>{option.description}</p>
            </article>
          </Link>
        ))}
      </div>
    </section>
  );
}
