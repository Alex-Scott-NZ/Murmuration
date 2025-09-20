// Custom Auto Mode Setup with User's Configurations
// Run this in the browser console to set up custom transitions

console.log('🎭 Setting up Custom Auto Mode with your configurations...');

// Clear any existing custom formations
clearCustomFormations();

// Configuration 1: Tight, Centered Formation
const config1 = {
  "parameters": {
    "separation": 0.08,
    "alignment": 0.5,
    "cohesion": 0.003,
    "noiseIntensity": 0.2,
    "visualRange": 35,
    "zoom": 0.9,
    "groupTension": 0.65,
    "centerAttraction": 0.14
  }
};

// Configuration 2: Super Cohesive, Distant View
const config2 = {
  "parameters": {
    "separation": 0.01,
    "alignment": 0.35,
    "cohesion": 0.007,
    "noiseIntensity": 0.3,
    "visualRange": 75,
    "zoom": 0.9,
    "groupTension": 0.1,
    "centerAttraction": 0.17
  }
};

// Configuration 3: Balanced Tight Formation
const config3 = {
  "parameters": {
    "separation": 0.05,
    "alignment": 0.35,
    "cohesion": 0.007,
    "noiseIntensity": 0.1,
    "visualRange": 60,
    "zoom": 0.9,
    "groupTension": 0.7,
    "centerAttraction": 0.13
  }
};

// Configuration 4: Loose, Wide View Formation
const config4 = {
  "parameters": {
    "separation": 0.05,
    "alignment": 0.35,
    "cohesion": 0.007,
    "noiseIntensity": 0.1,
    "visualRange": 60,
    "zoom": 0.5,
    "groupTension": 0.2,
    "centerAttraction": 0
  }
};

// Add each configuration
addCustomFormation(JSON.stringify(config1), "Tight Centered");
addCustomFormation(JSON.stringify(config2), "Super Cohesive");
addCustomFormation(JSON.stringify(config3), "Balanced Tight");
addCustomFormation(JSON.stringify(config4), "Loose Wide View");

console.log('✅ Added 4 custom formations');
console.log('🎯 Your configurations showcase interesting contrasts:');
console.log('   • Tight vs Loose grouping (tension 0.65 → 0.1 → 0.7 → 0.2)');
console.log('   • Visual range variety (35 → 75 → 60 → 60)');
console.log('   • Center attraction flow (0.14 → 0.17 → 0.13 → 0)');
console.log('   • Zoom transitions (0.9 → 0.9 → 0.9 → 0.5)');

// Enable custom auto mode
enableCustomAutoMode();

console.log('🚀 Custom Auto Mode is now active!');
console.log('🎨 Your murmuration will transition between these 4 beautiful configurations');
console.log('⚡ Speed preserved at your setting (0.2x)');
console.log('🎛️ Adjust Transition Speed slider to control how fast changes happen');