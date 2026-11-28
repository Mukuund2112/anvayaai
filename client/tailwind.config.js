export default { content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    
colors: {
  wine: '#030D13',      // Main page background - midnight ocean
  espresso: '#05273A',  // Navbar, footer, input boxes
  olive: '#05273A',     // Main cards and tiles
  taupe: '#3D7B98',     // Secondary accents and subtle elements
  pist: '#C69A48',      // Primary buttons - rich champagne gold
  gold: '#E5C783',      // Button hover, Add Product and Admin links
  cream: '#F0E5D9',     // Headings and bright text
  beige: '#ACBDCD',     // Body text - silver blue
  rose: '#E5C783',     // Home page tagline - soft champagne
  sand: '#17465A',      // Borders and dividers
  soft: '#7897A8'       // Secondary and muted text
},

    fontFamily: { display: ['Fraunces', 'Georgia', 'serif'], sans: ['"DM Sans"', 'system-ui', 'sans-serif'] } } } };
