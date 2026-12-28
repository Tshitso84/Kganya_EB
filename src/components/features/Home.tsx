import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { Play, School, Users, BookOpen, GraduationCap, ArrowRight, Globe, Shield, Zap, Sparkles, MessageCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../primitives/Button';
import { Link, useNavigate } from 'react-router-dom';
import { assetUrl } from '../../lib/urls';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
      delayChildren: 0.3
    }
  }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const }
  }
};

export function Home() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [navVisible, setNavVisible] = useState(true);
  
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > previous && latest > 150) {
      setNavVisible(false);
    } else {
      setNavVisible(true);
    }
  });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });

  const y = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.2]);

  return (
    <div className="min-h-screen selection:bg-secondary/10 selection:text-secondary overflow-hidden bg-surface font-sans">
      {/* Navbar — Editorial Glass */}
      <motion.nav 
        initial={{ y: 0 }}
        animate={{ y: navVisible ? 0 : -120 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="fixed top-0 inset-x-0 z-50 py-6 px-8"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between glass-floating px-8 py-4 rounded-xl shadow-ambient">
          <Link to="/" className="flex items-center gap-4 group cursor-pointer">
            <img
              src={assetUrl('favicon.svg')}
              alt="Kganya-Edu-Bridge Logo"
              className="w-12 h-12 rounded-xl shadow-sm transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col -gap-1">
              <span className="text-xl font-serif font-bold tracking-tight text-primary leading-none">Kganya</span>
              <span className="text-xs font-mono tracking-widest text-secondary uppercase font-bold">Edu Bridge</span>
            </div>
          </Link>
          
          <div className="hidden md:flex items-center gap-10 text-xs font-mono font-bold text-primary tracking-[0.2em] uppercase">
            <a href="#vault" className="hover:text-secondary transition-colors">Vault</a>
            <a href="#vault" className="hover:text-secondary transition-colors">Tutors</a>
            <a href="#connectivity" className="hover:text-secondary transition-colors">Access</a>
          </div>

          <div className="flex items-center gap-6">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex text-primary font-bold hover:text-secondary">Portal</Button>
            </Link>
            <Button 
              size="sm" 
              variant="outline"
              className="hidden sm:inline-flex border-secondary/20 text-secondary hover:bg-secondary/5 font-mono text-[10px] tracking-widest font-black uppercase"
              onClick={() => navigate('/login')}
            >
              Sign In
            </Button>
            <Link to="/register">
              <Button size="sm" className="btn-gradient border-none px-8 h-11 text-xs uppercase tracking-widest font-bold">Join Exchange</Button>
            </Link>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section — The Academic Pulse */}
      <section ref={containerRef} style={{ position: 'relative' }} className="relative pt-40 pb-32 md:pt-60 md:pb-52 overflow-hidden hero-gradient">
        <motion.div 
          style={{ y, opacity }}
          className="absolute inset-0 z-0"
        >
          <img 
            src="/bridge_ed_hero_bg_1775768096313.png" 
            alt="Pulse Network" 
            className="w-full h-full object-cover opacity-40 mix-blend-overlay"
          />
        </motion.div>

        <div className="relative z-10 max-w-7xl mx-auto px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <motion.div 
              className="lg:col-span-8"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <motion.div 
                variants={itemVariants}
                className="inline-flex items-center gap-3 px-4 py-2 rounded-md bg-secondary/10 text-secondary text-[10px] font-mono font-black uppercase tracking-[0.15em] mb-10 border border-secondary/20"
              >
                <div className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                The Reciprocal Academic Pulse
              </motion.div>
              
              <motion.h1 
                variants={itemVariants}
                className="text-7xl md:text-[120px] font-serif font-black leading-[0.9] tracking-tighter text-white mb-12"
              >
                Institutional <br />
                <span className="text-secondary-container italic">Excellence.</span>
              </motion.h1>
              
              <motion.p 
                variants={itemVariants}
                className="text-2xl md:text-3xl text-white/70 max-w-2xl font-sans font-light leading-relaxed mb-16"
              >
                A bespoke exchange platform bridging South Africa's elite schools and emerging innovators through verified reciprocity.
              </motion.p>
              
              <motion.div 
                variants={itemVariants}
                className="flex flex-col sm:flex-row gap-6"
              >
                <Link to="/register">
                  <Button size="lg" className="btn-gradient rounded-md border-none px-12 h-20 text-lg group shadow-2xl shadow-secondary/40">
                    Begin Exchange
                    <ArrowRight className="ml-4 w-6 h-6 transition-transform group-hover:translate-x-2" />
                  </Button>
                </Link>
                <div className="flex flex-col justify-center">
                  <div className="text-sm font-mono text-white/50 uppercase tracking-widest mb-2">Verified Status</div>
                  <div className="text-xl text-white font-serif italic">582 Active Institutions</div>
                </div>
              </motion.div>
            </motion.div>

            {/* Overlapping Media Container (Signature Move) */}
            <motion.div 
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.8, duration: 1 }}
              className="hidden lg:block lg:col-span-4 relative"
            >
              <div className="w-full aspect-[4/5] bg-surface-container-low rounded-xl overflow-hidden shadow-editorial relative">
                <img 
                  src={assetUrl('hero-academic.jpg')} 
                  className="w-full h-full object-cover scale-105" 
                  alt="South African students collaborating in library"
                />
              </div>
              {/* Overlapping Card */}
              <div className="absolute -bottom-12 -left-12 exchange-card w-64 shadow-ambient-lg hover-lift">
                <img src={assetUrl('hero-campus.jpg')} className="exchange-card-image" alt="Roedean School campus courtyard" />
                <div className="pt-8">
                  <h4 className="font-serif text-xl text-primary italic font-bold">Roedean School</h4>
                  <p className="text-xs font-mono text-secondary uppercase tracking-widest mt-1 font-bold">Active Exchange</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pillars — Tonal Section Transition (No-Line) */}
      <section id="vault" className="py-32 section-surface-elevated relative z-20">
        <div className="max-w-7xl mx-auto px-8">
          <div className="flex flex-col md:flex-row items-end justify-between gap-12 mb-24">
            <div className="max-w-2xl">
              <h2 className="text-5xl md:text-7xl font-serif font-black text-primary mb-8">Bespoke <br/>Reciprocity.</h2>
              <p className="text-xl text-on-surface-variant font-sans leading-relaxed">We reject the sterile templates of global EdTech. Our system mirrors the rhythm of South African innovation—Elite, Pulse-led, and Authoritative.</p>
            </div>
            <div className="hidden md:block w-32 h-1 bg-secondary rounded-full" />
          </div>
          
          <div className="grid md:grid-cols-3 gap-16">
            {[
              {
                title: "The Knowledge Vault",
                desc: "An elite repository of verified lesson plans and worksheets. Controlled, reciprocal, and high-impact.",
                tag: "Institutional"
              },
              {
                title: "Pulse Tutoring",
                desc: "Real-time mentorship loops where learners earn verified status through academic service.",
                tag: "High-Energy"
              },
              {
                title: "Masterclass Exchange",
                desc: "The premier hub for teacher-to-teacher professional evolution. SACE-aligned excellence.",
                tag: "Elite Access"
              }
            ].map((p, i) => (
              <div key={i} className="group relative">
                <div className="text-6xl font-serif text-secondary/10 mb-6 font-black italic">0{i+1}</div>
                <h3 className="text-3xl font-serif font-bold text-primary mb-6 group-hover:text-secondary transition-colors tracking-tight">{p.title}</h3>
                <p className="text-lg text-on-surface-variant mb-10 leading-relaxed">{p.desc}</p>
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-surface-container-highest rounded text-[10px] font-mono font-bold tracking-widest uppercase text-primary">
                  {p.tag}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Connectivity — Intentional Asymmetry */}
      <section id="connectivity" className="py-32 bg-primary relative overflow-hidden z-20">
        <div className="max-w-7xl mx-auto px-8 grid lg:grid-cols-12 gap-20">
          <div className="lg:col-span-12 mb-12">
            <span className="font-mono text-secondary text-xs font-black uppercase tracking-[0.4em] mb-4 block">The Universal Access Point</span>
            <h2 className="text-5xl md:text-7xl font-serif font-black text-white leading-none">Designed for <br/><span className="italic text-secondary-container">Absolute Impact.</span></h2>
          </div>
          
          <div className="lg:col-span-5 space-y-12">
            {[
              { level: "Level 1", title: "USSD Pulse", tech: "*120*KGANYA#", color: "from-secondary to-transparent" },
              { level: "Level 2", title: "WhatsApp Mirror", tech: "AI Mobile Concierge", color: "from-secondary-container to-transparent" },
              { level: "Level 3", title: "Offline Editorial", tech: "Intelligent PWA", color: "from-surface-container-low to-transparent" }
            ].map((t, i) => (
              <div key={i} className="group relative pl-12 border-l-2 border-white/10 hover:border-secondary transition-all">
                <span className="text-secondary text-[10px] font-mono font-black uppercase tracking-widest block mb-4">{t.level}</span>
                <h4 className="text-3xl font-serif text-white mb-2">{t.title}</h4>
                <p className="text-white/40 font-mono text-xs tracking-widest uppercase">{t.tech}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7">
             <div className="w-full aspect-video bg-white/5 rounded-2xl overflow-hidden relative shadow-2xl glass-dark group">
                <div className="absolute inset-0 bg-gradient-to-br from-secondary/20 to-transparent mix-blend-overlay group-hover:bg-secondary/30 transition-all" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform cursor-pointer">
                    <Play className="w-8 h-8 text-white fill-white" />
                  </div>
                </div>
             </div>
          </div>
        </div>
      </section>

      {/* Final Action — High Editorial CTA */}
      <section className="py-48 bg-surface-container-low transition-all z-20 relative">
        <div className="max-w-4xl mx-auto px-8 text-center">
          <img src={assetUrl('logo_v2.svg')} className="w-24 h-24 mx-auto mb-16" alt="Kganya-Edu-Bridge Emblem" />
          <h2 className="text-6xl md:text-8xl font-serif font-black text-primary leading-[0.9] mb-12">Building the <br/><span className="underline decoration-secondary decoration-8 underline-offset-8">Reciprocal Age.</span></h2>
          <div className="flex flex-col sm:flex-row gap-8 justify-center items-center mt-20">
            <Link to="/register">
              <Button size="lg" className="btn-gradient rounded-md border-none px-16 h-24 text-2xl shadow-ambient-lg group">
                Start Your Exchange
              </Button>
            </Link>
            <div className="text-left">
              <span className="block text-primary font-mono text-xs font-black uppercase tracking-widest">Foundation Trust</span>
              <span className="block text-primary font-serif italic text-lg opacity-60">Free for Public Schooling</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer — Institutional Footer */}
      <footer className="bg-primary py-32 relative z-20">
        <div className="max-w-7xl mx-auto px-8 grid md:grid-cols-4 gap-20">
          <div className="md:col-span-2">
            <div className="flex items-center gap-4 mb-12">
               <img src={assetUrl('logo-mark-dark.svg')} className="w-12 h-12" alt="Kganya-Edu-Bridge" />
               <span className="text-3xl font-serif font-black text-white">Kganya Edu Bridge</span>
            </div>
            <p className="text-white/40 text-xl font-sans leading-relaxed max-w-sm">
              The Academic Pulse of South African schools. Bridging the gap between institutional excellence and modern innovators.
            </p>
          </div>
          <div>
            <h5 className="font-mono text-secondary text-xs font-black uppercase tracking-[0.3em] mb-10">Academic Access</h5>
            <ul className="space-y-6 text-white/60 font-serif text-lg italic">
              <li><Link to="/login" className="hover:text-white transition-colors">The Vault</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Tutors</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">SACE Masterclass</Link></li>
            </ul>
          </div>
          <div>
            <h5 className="font-mono text-secondary text-xs font-black uppercase tracking-[0.3em] mb-10">Governance</h5>
            <ul className="space-y-6 text-white/60 font-serif text-lg italic">
              <li><Link to="/register" className="hover:text-white transition-colors">Register School</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Guardian Protocol</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-8 border-t border-white/5 mt-32 pt-12 flex justify-between items-center text-white/20 font-mono text-[10px] uppercase tracking-widest">
          <span>© 2026 Kganya Edu Bridge. Established for Reciprocal Exchange.</span>
          <div className="flex gap-8">
             <span>Pretoria</span>
             <span>Johannesburg</span>
             <span>Cape Town</span>
          </div>
        </div>
      </footer>
    </div>
  );
}