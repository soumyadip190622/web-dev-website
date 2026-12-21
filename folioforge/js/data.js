/* =====================================================================
   FolioForge  -  EDIT ONLY THIS FILE to manage the whole website.

   ADD A DEMO       1) Put the demo website in its own folder:  demos/my-new-demo/
                       (it needs an index.html; images and css/js go in the same folder)
                    2) Add one entry to the  demos  list below. Done.
   ADD A DEVELOPER  Add one entry to the  developers  list below.
                    Put the photo in assets/img/ (or leave photo:"" for initials).
   EDIT PRICES / FAQ / CONTACT  Change the text below. Prices are sample values.
   ===================================================================== */
const SITE = {
  brand: "FolioForge",
  tagline: "Student-built portfolio websites",

  contact: {
    email: "samantasoumyadip182@gmail.com",   // orders arrive here (via FormSubmit)
    phone: "+91 8597519237",
    whatsapp: "918597519237",                 // country code + number, digits only. "" hides WhatsApp
    location: "Kolkata, West Bengal, India",
    hours: "We reply within 24 hours"
  },

  /* UPI QR payment checkout settings (decoded from your uploaded QR) */
  payment: {
    qrImage: "assets/img/payment-qr.png",     // static fallback if dynamic QR canvas is unavailable
    payeeName: "SOUMYADIP SAMANTA",           // exact payee name from your UPI QR
    upiId: "8597519237@ptyes",                // enables dynamic QR with auto-filled amount + Copy UPI ID button
    note: "The exact payable amount is automatically set in this QR code. Pay using any UPI app, then submit your 12-digit UTR number on WhatsApp."
  },

  social: {
    instagram: "https://www.instagram.com/devwork1906/",
    linkedin: "https://www.linkedin.com/in/soumyadip-samanta-31b9b3428/",
    github: "https://github.com/soumyadip190622"
  },

  hero: {
    badge: "Now taking student orders",
    // Wrap words in *stars* to highlight them
    title: "Get a portfolio that *gets you noticed.*",
    text: "Pick a ready-made design, tell us about yourself, and a student developer builds your personal website. Fast, affordable and fully responsive.",
    // {demos} and {devs} are filled in automatically
    stats: [
      { value: "{demos}+", label: "Ready designs" },
      { value: "{devs}", label: "Student developers" },
      { value: "3-7", label: "Days to deliver" }
    ]
  },

  /* What kind of portfolio does the student need? (shown as cards + a form field) */
  types: [
    { icon: "fa-laptop-code",           title: "Developer Portfolio",     text: "Projects, GitHub feed, skills and tech stack." },
    { icon: "fa-graduation-cap",        title: "Student / Fresher",       text: "Education, marks, achievements and resume." },
    { icon: "fa-pen-ruler",             title: "Designer / Creative",     text: "Case studies and a gallery-first layout." },
    { icon: "fa-file-lines",            title: "Resume / CV Website",     text: "A clean online resume with a download button." },
    { icon: "fa-camera-retro",          title: "Photographer / Creator",  text: "Big imagery, reels and a booking form." },
    { icon: "fa-wand-magic-sparkles",   title: "Something Custom",        text: "Tell us your idea and we design it from scratch." }
  ],

  /* Packages / pricing (sample prices - change them) */
  pricingMeta: {
    expressFee: 499,
    expressNote: "Priority queue — cuts delivery time by up to 2 days"
  },
  plans: [
    {
      title: "Starter", price: "₹1,899", numericPrice: 1899, per: "one-time", icon: "fa-seedling",
      deliveryDays: [2, 3],
      text: "A one-page portfolio built from any ready design.",
      features: ["1 ready-made design", "Your details, photo and links", "Fully responsive", "Contact form", "Delivered in about 3 days"]
    },
    {
      title: "Pro", price: "₹2,999", numericPrice: 2999, per: "one-time", icon: "fa-rocket", popular: true,
      deliveryDays: [4, 5],
      text: "Multi-section site with your projects and extras.",
      features: ["Everything in Starter", "Live GitHub projects section", "Colour and font changes", "2 rounds of revisions", "Deployed online for you"]
    },
    {
      title: "Premium", price: "₹3,899", numericPrice: 3899, per: "one-time", icon: "fa-gem",
      deliveryDays: [5, 7],
      text: "A custom look and feel made only for you.",
      features: ["Everything in Pro", "Custom design and animations", "Custom domain setup help", "SEO basics", "30 days of support"]
    }
  ],

  /* Optional extras shown as checkboxes in the order form + Price Estimator */
  addons: [
    { name: "Custom domain setup", price: 399, days: 1, note: "DNS, HTTPS & custom URL setup help" },
    { name: "Resume / CV PDF", price: 299, days: 1, note: "Downloadable, matching resume button" },
    { name: "Hosting and deployment", price: 249, days: 0, note: "Live deployment on Vercel / Netlify / GitHub Pages" },
    { name: "Working contact form", price: 199, days: 0, note: "Email & WhatsApp instant inquiry routing" },
    { name: "Blog section", price: 599, days: 2, note: "Clean article layout you can edit easily" },
    { name: "Logo and brand colours", price: 349, days: 1, note: "Custom monogram mark & palette tuning" }
  ],

  /* Honest quality guarantees shown below the hero */
  highlights: [
    { icon: "fa-bolt", title: "Fast & Lightweight", text: "Clean HTML, CSS & JS with zero bloated frameworks." },
    { icon: "fa-mobile-screen-button", title: "Responsive Everywhere", text: "Tested on desktop, tablet and phone viewports." },
    { icon: "fa-file-code", title: "Easy Self-Updates", text: "All your content lives in one simple data.js file." },
    { icon: "fa-wand-magic-sparkles", title: "Bro AI Built-In", text: "Ask questions about designs, pricing & devs anytime." }
  ],

  /* Technologies showcased across FolioForge & its demos */
  techStack: [
    { name: "HTML5", group: "Frontend" },
    { name: "CSS3 / Glass UI", group: "Frontend" },
    { name: "JavaScript", group: "Frontend" },
    { name: "TypeScript", group: "Frontend" },
    { name: "React", group: "Frontend" },
    { name: "Tailwind", group: "Frontend" },
    { name: "Python", group: "Backend & Tools" },
    { name: "Node.js", group: "Backend & Tools" },
    { name: "MongoDB", group: "Backend & Tools" },
    { name: "GitHub API", group: "Integration" },
    { name: "Gemini AI", group: "AI" }
  ],

  /* Real sample projects featured inside the live demos */
  demoHighlights: [
    { name: "Complete_C_Practice", language: "C", description: "Complete C programming practice repository covering fundamentals, problem-solving, and essential concepts." },
    { name: "Name_Sangam", language: "HTML", description: "A name-generating web app that blends names into unique, meaningful combinations for brands and couples." },
    { name: "Calculator (NEON X PRO)", language: "Python", description: "Futuristic Python scientific calculator with neon dark UI, DEG/RAD modes, history and keyboard support." },
    { name: "Portfolio_Generator", language: "TypeScript", description: "Tool to generate a personal portfolio website in a very easy way." },
    { name: "Arrow-Puzzle", language: "Python", description: "An engaging arrow-based puzzle game with smooth round progression." }
  ],

  process: [
    { icon: "fa-swatchbook",   title: "Pick a design",     text: "Browse the live demos below. Preview each one on desktop, tablet and phone." },
    { icon: "fa-pen-to-square", title: "Share your details", text: "Fill the short order form with your info, links and anything you want on the site." },
    { icon: "fa-code",          title: "We build it",        text: "A student developer builds your site and sends you a preview link." },
    { icon: "fa-paper-plane",   title: "Launch",             text: "Review, request changes, and we publish it online for you." }
  ],

  /* ---------------------------------------------------------------
     DEMOS  -  one entry per demo website.
     folder   : folder inside /demos
     entry    : html file to open (default index.html)
     category : used for the filter buttons (use any name you like)
     tags     : small labels (also searchable)
     badge    : optional ribbon text, e.g. "New" or "Most popular"
     featured : true to show it in the rotating hero preview
     thumb    : optional image (e.g. "assets/img/thumb-x.jpg") to use instead of a live preview
     --------------------------------------------------------------- */
  demosPerPage: 6,
  demos: [
    {
      title: "Neon Glass Pro",
      folder: "demos/neon-glass",
      category: "Developer",
      tags: ["Dark", "Glass", "Animated", "3D tilt"],
      bestFor: "Developers, CS students & GitHub-heavy profiles",
      description: "Cinematic dark portfolio with a particle background, typing roles, 3D tilt cards and live GitHub projects.",
      badge: "Most popular",
      featured: true
    },
    {
      title: "Glass Aurora",
      folder: "demos/glass-aurora",
      category: "Developer",
      tags: ["Dark", "Glass", "Clean"],
      bestFor: "Modern devs who want sleek glass UI without visual clutter",
      description: "Frosted glass cards over a softly moving gradient. Smooth, modern and easy to read.",
      featured: true
    },
    {
      title: "Sky Light",
      folder: "demos/sky-light",
      category: "Student",
      tags: ["Light", "Minimal", "Friendly"],
      bestFor: "Freshers, students & bright recruiter-ready resumes",
      description: "Bright, friendly layout with a morphing photo shape and soft blue cards. Great for freshers.",
      badge: "Beginner friendly",
      featured: true
    }
    /* ,{ title: "My Next Demo", folder: "demos/my-next-demo", category: "Designer", tags: ["Bold"], description: "..." } */
  ],

  /* ---------------------------------------------------------------
     DEVELOPERS  -  one entry per developer. Add, remove or reorder freely.
     photo     : "assets/img/name.jpg"  (or "" to show initials)
     available : true / false  (shows a green "Available" or grey "Busy" label)
     links     : github, linkedin, instagram, email, portfolio  (leave out what you don't have)
     --------------------------------------------------------------- */
  developers: [
    {
      name: "Soumyadip Samanta",
      role: "Web & Python Developer",
      photo: "assets/img/soumyadip.jpg",
      bio: "B.Tech CSE student at IEM Kolkata. I love building responsive websites and Python tools, and I learn by building.",
      skills: ["HTML", "CSS", "JavaScript", "Python"],
      projects: 12,
      available: true,
      links: {
        github: "https://github.com/soumyadip190622",
        linkedin: "https://www.linkedin.com/in/soumyadip-samanta-31b9b3428/",
        instagram: "https://www.instagram.com/soumyadip5024/",
        email: "samantasoumyadip182@gmail.com"
      }
    },
    {
      name: "Sahnik Marik",
      role: "Frontend Developer",
      photo: "",
      bio: "Placeholder profile. Replace this with your teammate's real name, photo, bio and links in js/data.js.",
      skills: ["React", "Tailwind", "UI Design"],
      projects: 0,
      available: true,
      links: {
        github: "https://github.com/soumyadip190622",
        linkedin: "https://www.linkedin.com/in/soumyadip-samanta-31b9b3428/",
        instagram: "https://www.instagram.com/soumyadip5024/",
        email: "samantasoumyadip182@gmail.com"
      }
    },
    {
      name: "Snehasish Mondal",
      role: "Full-Stack Developer",
      photo: "",
      bio: "Placeholder profile. Add as many developers as you like. They appear here and in the order form.",
      skills: ["Node.js", "MongoDB", "APIs"],
      projects: 0,
      available: false,
      links: {
        github: "https://github.com/soumyadip190622",
        linkedin: "https://www.linkedin.com/in/soumyadip-samanta-31b9b3428/",
        instagram: "https://www.instagram.com/soumyadip5024/",
        email: "samantasoumyadip182@gmail.com"
      }
    }
  ],

  /* "Join the team" card at the end of the developer list. Set to null to hide it. */
  joinCard: {
    title: "Want to join the team?",
    text: "Student developer who loves building? Tell us about your work and we may add you here."
  },

  faqs: [
    { q: "How long does it take to get my portfolio?", a: "Starter sites usually take about 3 days, Pro 4-5 days and Premium 5-7 days, depending on how quickly you send your details." },
    { q: "What do I need to give you?", a: "Your name, photo, education, skills, project links and social profiles. The order form tells you exactly what to include, and you can also send it later on WhatsApp or email." },
    { q: "Can I ask for changes after it is built?", a: "Yes. Every package includes revisions, and Premium comes with 30 days of support for small updates." },
    { q: "Will my site work on mobile?", a: "Every design is fully responsive. You can check each one on desktop, tablet and phone in the live preview before you choose." },
    { q: "Do I get a link to share?", a: "Yes. We deploy your site online and give you the link. If you want your own domain, pick the custom domain add-on." },
    { q: "Can I update the site myself later?", a: "Yes. All your details live in one simple data file, so even a beginner can edit text, links and projects without touching the layout." }
  ]
};
