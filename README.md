# Advanced Murmuration Simulation

A scientifically accurate, browser-based starling murmuration simulation built with vanilla JavaScript and HTML5 Canvas. This simulation implements cutting-edge research findings about flocking behavior, multi-scale interactions, and emergent dynamics.

## 🎯 Features

### Research-Based Implementation
- **7-Neighbor Topological Rule**: Each bird tracks 6-7 nearest neighbors using topological distance
- **Multi-Scale Interactions**: Local (collision avoidance) → Medium (pattern formation) → Global (navigation)
- **Scale-Free Correlations**: Information propagation across entire flocks
- **Personality Traits**: Individual birds have aggressiveness, curiosity, sociability, and energy levels
- **Stress & Energy Systems**: Dynamic response to crowding and threats

### Advanced Noise Systems
- **Curl Noise**: Divergence-free vector fields for fluid motion
- **Multi-Octave Fractional Brownian Motion**: Hierarchical noise application
- **4D Sampling**: Smooth temporal evolution
- **Turbulence & Ridge Functions**: Complex environmental flows

### Interactive Controls
- **Real-time Parameter Adjustment**: All flocking parameters adjustable during runtime
- **Behavior Presets**: Tight flocking, loose exploration, panic mode, streaming
- **Visual Options**: Trails, density heatmaps, velocity fields, multiple color schemes
- **Performance Scaling**: 500-5000+ birds with smooth performance

### Rendering Features
- **Realistic Bird Geometry**: Dynamic wing animation synchronized to velocity
- **Multi-layer Rendering**: Trails, density visualization, atmospheric effects
- **Advanced Visual Effects**: Fog, motion blur, bloom, stress indicators
- **Multiple Color Schemes**: Classic, sunset, thermal, ocean themes

## 🚀 Getting Started

1. **Clone or Download** the project files
2. **Open** `index.html` in a modern web browser
3. **Preview in VSCode**: Use the Live Server extension or preview directly

No build process required - runs entirely in the browser!

## 🎮 Controls

### Keyboard Shortcuts
- **H** - Toggle control panel visibility
- **R** - Reset simulation with new random positions
- **Space** - Pause/unpause simulation
- **F** - Toggle fullscreen mode
- **1-4** - Apply behavior presets (tight, loose, panic, streaming)
- **5** - Randomize all parameters
- **T** - Toggle motion trails
- **P** - Toggle predator mode (mouse becomes threat)
- **V** - Toggle velocity field visualization
- **D** - Toggle density heatmap
- **C** - Cycle through color schemes
- **Esc** - Exit fullscreen

### Mouse Interactions
- **Left Click** - Create temporary attractor point
- **Right Click** - Create temporary repulsor point
- **Mouse Wheel** - Adjust simulation speed
- **Mouse Movement** - Predator influence (when predator mode enabled)

### Control Panel
- **Bird Count**: 100-5000 birds with real-time adjustment
- **Flocking Parameters**: Separation, alignment, cohesion strength
- **Behavior Settings**: Speed multiplier, noise intensity, visual range
- **Preset Buttons**: Quick behavior configuration
- **Visual Options**: Trails, color schemes, predator mode

## 🧬 Scientific Foundation

### Core Research Implementation
Based on recent findings in collective animal behavior:

1. **Topological vs Metric Distance**: Birds interact with a fixed number of neighbors (typically 7) rather than all birds within a radius
2. **Multi-Scale Interactions**: Three distinct interaction ranges with different behavioral rules
3. **Critical Dynamics**: The system operates "on the brink" between order and chaos
4. **Individual Variation**: Personality traits create realistic heterogeneity in the flock

### Flocking Algorithm
The simulation implements the classic Reynolds boids model enhanced with modern research:

- **Separation**: Avoid crowding with nearby flockmates
- **Alignment**: Steer towards average heading of neighbors  
- **Cohesion**: Move towards average position of neighbors
- **Noise**: Environmental variation and individual exploration
- **Boundary**: Gentle steering to keep birds in view

### Performance Optimizations
- **Spatial Grid**: O(n) neighbor finding using spatial partitioning
- **Level of Detail**: Distance-based rendering optimization
- **Canvas Optimization**: Efficient 2D rendering with compositing
- **Memory Management**: Object pooling and minimal allocations

## 🎨 Customization

### Adding New Presets
Modify the `presets` object in `flock.js`:

```javascript
newPreset: {
    separation: 0.1,
    alignment: 0.2,
    cohesion: 0.005,
    noiseIntensity: 0.8,
    speedMultiplier: 1.5
}
```

### Creating Custom Color Schemes
Add new gradients in `renderer.js`:

```javascript
customScheme: () => {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, '#color1');
    gradient.addColorStop(1, '#color2');
    return gradient;
}
```

### Extending Bird Behavior
Modify the `Bird` class to add new forces or behaviors:

```javascript
calculateCustomForce(params) {
    // Implement custom behavior
    return forceVector;
}
```

## 📊 Performance Guidelines

### Recommended Settings
- **Desktop**: 2000-5000 birds
- **Laptop**: 1000-2000 birds  
- **Tablet**: 500-1000 birds
- **Phone**: 200-500 birds

### Optimization Tips
- Reduce bird count for better performance
- Disable trails on slower devices
- Use "classic" color scheme for best performance
- Lower noise intensity reduces computation

## 🔬 Research Applications

This simulation can be used for:

- **Educational Demonstrations**: Visualizing emergence and collective behavior
- **Parameter Studies**: Exploring how changes affect flock dynamics
- **Algorithm Testing**: Comparing different flocking algorithms
- **Art and Visualization**: Creating beautiful generative animations

## 🛠️ Technical Details

### Browser Compatibility
- **Chrome/Edge**: Full feature support
- **Firefox**: Full feature support
- **Safari**: Full feature support
- **Mobile**: Basic support (reduced bird count recommended)

### File Structure
```
murmuration/
├── index.html          # Main entry point
├── css/
│   └── styles.css      # UI styling
├── js/
│   ├── main.js         # Application controller
│   ├── bird.js         # Bird behavior and rendering
│   ├── flock.js        # Flock management and spatial optimization
│   ├── noise.js        # Perlin noise and flow fields
│   ├── controls.js     # UI control panel management
│   ├── renderer.js     # Advanced rendering and visual effects
│   └── vector.js       # 2D vector mathematics
└── README.md           # This file
```

### Dependencies
- **None!** Pure vanilla JavaScript implementation
- Uses modern ES6+ features (modules, classes, arrow functions)
- HTML5 Canvas for high-performance 2D rendering

## 🎓 Educational Value

Perfect for demonstrating:
- **Emergence**: How simple rules create complex patterns
- **Self-Organization**: Order arising without central control
- **Collective Intelligence**: Group decision-making
- **Critical Phenomena**: Systems at the edge of chaos
- **Computer Graphics**: Real-time rendering and animation

## 🚀 Future Enhancements

Potential additions:
- **3D Visualization**: WebGL implementation for true 3D flocking
- **Multiple Species**: Different bird types with unique behaviors
- **Environmental Physics**: Wind, obstacles, food sources
- **WebGPU Compute**: Massive flocks with GPU acceleration
- **VR/AR Support**: Immersive murmuration experience

## 📝 License

This project is open source and available under the MIT License. Feel free to use, modify, and distribute for educational or commercial purposes.

## 🙏 Acknowledgments

Based on research by:
- Reynolds, C. W. (1987) - Original Boids algorithm
- Ballerini, M. et al. (2008) - Topological interactions in flocking
- Cavagna, A. et al. (2010) - Scale-free correlations
- Bialek, W. et al. (2012) - Statistical mechanics of flocks

---

**Enjoy exploring the beautiful mathematics of collective motion!** 🐦✨