import { Flock } from './flock.js';
import { NoiseGenerator } from './noise.js';
import { ControlPanel } from './controls.js';
import { Renderer } from './renderer.js';
import { Vector2 } from './vector.js';
import { AutoModeManager } from './automode.js';

class MurmurationSimulation {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.flock = new Flock(1000);
        this.noise = new NoiseGenerator();
        this.renderer = new Renderer(this.canvas);
        this.controls = null;
        this.autoMode = null;
        
        this.mousePos = null;
        this.isPaused = false;
        this.isFullscreen = false;
        
        this.camera = {
            zoom: 1.0,
            targetZoom: 1.0,
            x: 0,
            y: 0
        };
        
        this.time = 0;
        this.lastTime = 0;
        this.frameCount = 0;
        this.fps = 60;
        this.fpsUpdateInterval = 60;
        
        this.parameters = {
            separation: 0.08,
            alignment: 0.15,
            cohesion: 0.003,
            speedMultiplier: 1.0,
            noiseIntensity: 0.5,
            visualRange: 35,
            protectedRange: 8,
            maxSpeed: 4,
            minSpeed: 2,
            showTrails: false,
            predatorMode: false,
            colorScheme: 'classic',
            showDensity: false,
            showVelocityField: false,
            motionBlur: 0,
            bloom: 0,
            zoom: 1.0,
            groupTension: 0.5,
            centerAttraction: 0.0,
            autoMode: false,
            transitionSpeed: 1.0,
            showStats: true
        };
        
        this.init();
    }
    
    init() {
        this.setupCanvas();
        this.setupControls();
        this.setupEventListeners();
        this.start();
    }
    
    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.flock.setBounds(this.canvas.width, this.canvas.height);
        this.renderer.resize(this.canvas.width, this.canvas.height);
    }
    
    setupControls() {
        this.controls = new ControlPanel(this.flock, (param, value) => {
            this.handleParameterChange(param, value);
        });
        
        this.autoMode = new AutoModeManager(this.controls);
    }
    
    handleParameterChange(param, value) {
        if (this.parameters.hasOwnProperty(param)) {
            this.parameters[param] = value;
        }
        
        if (param === 'zoom') {
            this.camera.zoom = value;
            this.camera.targetZoom = value;
        }
        
        if (param === 'groupTension') {
            // Group tension affects how tightly birds group together
            // No reset needed - affects ongoing behavior
        }
        
        if (param === 'autoMode') {
            if (value) {
                this.autoMode.activate(this.parameters);
            } else {
                this.autoMode.deactivate();
            }
        }
        
        if (param === 'preset') {
            const preset = this.flock.applyPreset(value);
            if (preset) {
                Object.assign(this.parameters, preset);
            }
        }
    }
    
    setupEventListeners() {
        this.setupKeyboardEvents();
        this.setupMouseEvents();
        this.setupCanvasEvents();
    }
    
    setupKeyboardEvents() {
        document.addEventListener('keydown', (e) => {
            switch(e.key.toLowerCase()) {
                case 'h':
                    this.controls.toggle();
                    break;
                case 'r':
                    this.flock.reset();
                    break;
                case ' ':
                    e.preventDefault();
                    this.togglePause();
                    break;
                case 'f':
                    this.toggleFullscreen();
                    break;
                case '1':
                    this.controls.applyPreset('tight');
                    break;
                case '2':
                    this.controls.applyPreset('loose');
                    break;
                case '3':
                    this.controls.applyPreset('panic');
                    break;
                case '4':
                    this.controls.applyPreset('streaming');
                    break;
                case '5':
                    this.controls.applyPreset('unity');
                    break;
                case '6':
                    this.randomizeParameters();
                    break;
                case 't':
                    this.parameters.showTrails = !this.parameters.showTrails;
                    this.controls.setParameter('showTrails', this.parameters.showTrails);
                    break;
                case 'p':
                    this.parameters.predatorMode = !this.parameters.predatorMode;
                    this.controls.setParameter('predatorMode', this.parameters.predatorMode);
                    break;
                case 'v':
                    this.parameters.showVelocityField = !this.parameters.showVelocityField;
                    break;
                case 'd':
                    this.parameters.showDensity = !this.parameters.showDensity;
                    break;
                case 'c':
                    this.cycleColorScheme();
                    break;
                case 'a':
                    this.toggleAutoMode();
                    break;
                case 's':
                    this.toggleStats();
                    break;
                case 'escape':
                    if (this.isFullscreen) {
                        this.toggleFullscreen();
                    }
                    break;
            }
        });
    }
    
    setupMouseEvents() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mousePos = new Vector2(
                e.clientX - rect.left,
                e.clientY - rect.top
            );
        });
        
        this.canvas.addEventListener('mouseleave', () => {
            this.mousePos = null;
        });
        
        this.canvas.addEventListener('click', (e) => {
            if (!this.parameters.predatorMode) {
                const rect = this.canvas.getBoundingClientRect();
                const clickPos = new Vector2(
                    e.clientX - rect.left,
                    e.clientY - rect.top
                );
                this.createAttractor(clickPos);
            }
        });
        
        this.canvas.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const clickPos = new Vector2(
                e.clientX - rect.left,
                e.clientY - rect.top
            );
            this.createRepulsor(clickPos);
        });
    }
    
    setupCanvasEvents() {
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 1.1 : 0.9;
            this.parameters.speedMultiplier *= delta;
            this.parameters.speedMultiplier = Math.max(0.1, Math.min(3.0, this.parameters.speedMultiplier));
            this.controls.setParameter('speedMultiplier', this.parameters.speedMultiplier);
        });
    }
    
    createAttractor(position) {
        const attractorForce = 2;
        const attractorRadius = 100;
        
        for (let bird of this.flock.birds) {
            const distance = bird.position.distanceTo(position);
            if (distance < attractorRadius) {
                const force = position.clone().sub(bird.position);
                force.normalize();
                force.multiplyScalar(attractorForce / Math.max(1, distance));
                bird.acceleration.add(force);
            }
        }
    }
    
    createRepulsor(position) {
        const repulsorForce = 5;
        const repulsorRadius = 150;
        
        for (let bird of this.flock.birds) {
            const distance = bird.position.distanceTo(position);
            if (distance < repulsorRadius) {
                const force = bird.position.clone().sub(position);
                force.normalize();
                force.multiplyScalar(repulsorForce / Math.max(1, distance));
                bird.acceleration.add(force);
                bird.stress = Math.min(1, bird.stress + 0.3);
            }
        }
    }
    
    togglePause() {
        this.isPaused = !this.isPaused;
        if (!this.isPaused) {
            this.lastTime = performance.now();
        }
    }
    
    toggleFullscreen() {
        if (!this.isFullscreen) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
        this.isFullscreen = !this.isFullscreen;
    }
    
    cycleColorScheme() {
        const schemes = ['classic', 'sunset', 'thermal', 'ocean'];
        const currentIndex = schemes.indexOf(this.parameters.colorScheme);
        const nextIndex = (currentIndex + 1) % schemes.length;
        this.parameters.colorScheme = schemes[nextIndex];
        this.controls.setParameter('colorScheme', this.parameters.colorScheme);
    }
    
    toggleStats() {
        const statsPanel = document.getElementById('stats');
        if (statsPanel) {
            statsPanel.style.display = statsPanel.style.display === 'none' ? 'block' : 'none';
        }
    }
    
    toggleAutoMode() {
        this.parameters.autoMode = !this.parameters.autoMode;
        this.controls.setParameter('autoMode', this.parameters.autoMode);
        
        if (this.parameters.autoMode) {
            this.autoMode.activate(this.parameters);
        } else {
            this.autoMode.deactivate();
        }
    }
    
    randomizeParameters() {
        this.parameters.separation = 0.05 + Math.random() * 0.15;
        this.parameters.alignment = 0.05 + Math.random() * 0.25;
        this.parameters.cohesion = 0.001 + Math.random() * 0.004;
        this.parameters.noiseIntensity = Math.random() * 1.5;
        this.parameters.speedMultiplier = 0.5 + Math.random() * 2;
        
        this.controls.setParameter('separation', this.parameters.separation);
        this.controls.setParameter('alignment', this.parameters.alignment);
        this.controls.setParameter('cohesion', this.parameters.cohesion);
        this.controls.setParameter('noiseIntensity', this.parameters.noiseIntensity);
        this.controls.setParameter('speedMultiplier', this.parameters.speedMultiplier);
    }
    
    update(currentTime) {
        if (this.isPaused) return;
        
        const deltaTime = currentTime - this.lastTime;
        this.time += deltaTime;
        
        // Update auto mode parameters
        if (this.parameters.autoMode) {
            const autoParams = this.autoMode.update(currentTime);
            if (autoParams) {
                // Apply auto mode parameters directly (excluding speed which is preserved)
                Object.keys(autoParams).forEach(param => {
                    if (param !== 'speedMultiplier' && this.parameters.hasOwnProperty(param)) {
                        this.parameters[param] = autoParams[param];
                        
                        // Update camera zoom target for smooth interpolation
                        if (param === 'zoom') {
                            this.camera.targetZoom = autoParams[param];
                        }
                        
                        // Group tension affects ongoing behavior automatically
                    }
                });
            }
        }
        
        // Very smooth zoom interpolation over ~10 seconds
        const zoomSpeed = 0.008; // Much slower for gradual 10-second transitions
        const zoomDiff = this.camera.targetZoom - this.camera.zoom;
        if (Math.abs(zoomDiff) > 0.001) {
            this.camera.zoom += zoomDiff * zoomSpeed;
        } else {
            this.camera.zoom = this.camera.targetZoom;
        }
        
        this.flock.update(
            this.parameters,
            this.noise,
            this.time,
            this.parameters.predatorMode ? this.mousePos : null,
            this.camera
        );
        
        this.updateFPS(currentTime);
        this.updateStats();
    }
    
    updateFPS(currentTime) {
        this.frameCount++;
        
        if (this.frameCount % this.fpsUpdateInterval === 0) {
            this.fps = 1000 / ((currentTime - this.lastTime) / this.fpsUpdateInterval);
            this.controls.updateFPS(this.fps);
        }
    }
    
    updateStats() {
        this.controls.updateStats(this.flock.stats);
    }
    
    render() {
        this.renderer.clear(this.parameters.colorScheme);
        
        if (this.parameters.showTrails) {
            this.renderer.drawTrails(this.flock.birds, this.parameters, this.camera);
        }
        
        if (this.parameters.showDensity) {
            this.renderer.drawDensityHeatmap(this.flock, this.parameters);
        }
        
        this.renderer.drawBirds(this.flock.birds, this.parameters, this.camera);
        
        if (this.parameters.showVelocityField) {
            this.renderer.drawVelocityField(this.flock.birds, this.parameters);
        }
        
        if (this.parameters.predatorMode) {
            this.renderer.drawPredatorInfluence(this.mousePos, this.parameters, this.camera);
        }
        
        this.renderer.applyPostProcessing(this.parameters);
    }
    
    animate(currentTime) {
        this.update(currentTime);
        this.render();
        this.lastTime = currentTime;
        requestAnimationFrame((time) => this.animate(time));
    }
    
    start() {
        this.lastTime = performance.now();
        requestAnimationFrame((time) => this.animate(time));
        
        console.log('🐦 Murmuration Simulation Started');
        console.log('📖 Controls:');
        console.log('  H - Toggle control panel');
        console.log('  R - Reset simulation');
        console.log('  Space - Pause/unpause');
        console.log('  F - Toggle fullscreen');
        console.log('  1-5 - Apply presets');
        console.log('  6 - Randomize parameters');
        console.log('  T - Toggle trails');
        console.log('  P - Toggle predator mode');
        console.log('  V - Toggle velocity field');
        console.log('  D - Toggle density heatmap');
        console.log('  C - Cycle color schemes');
        console.log('  A - Toggle auto mode');
        console.log('  S - Toggle stats display');
        console.log('  💡 Use Copy Settings button to capture configurations');
        console.log('  💡 Send settings JSON to create custom auto modes');
        console.log('  Left click - Create attractor');
        console.log('  Right click - Create repulsor');
        console.log('  Mouse wheel - Adjust speed');
    }
    
    exportConfiguration() {
        const config = {
            parameters: this.parameters,
            flockSize: this.flock.birds.length,
            timestamp: new Date().toISOString(),
            version: '1.0'
        };
        
        const dataStr = JSON.stringify(config, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const link = document.createElement('a');
        link.setAttribute('href', dataUri);
        link.setAttribute('download', `murmuration-config-${Date.now()}.json`);
        link.click();
    }
    
    importConfiguration(configJson) {
        try {
            const config = JSON.parse(configJson);
            if (config.parameters) {
                Object.assign(this.parameters, config.parameters);
                this.controls.updateDisplayValues();
                
                if (config.birdCount) {
                    this.flock.updateBirdCount(config.birdCount);
                }
                
                return true;
            }
        } catch (error) {
            console.error('Failed to import configuration:', error);
        }
        return false;
    }
    
    // Add configuration to custom auto mode
    addToCustomAutoMode(configJson, name = null) {
        try {
            const config = JSON.parse(configJson);
            if (config.parameters) {
                const formationName = this.autoMode.addCustomFormation(config.parameters, name || config.name);
                console.log(`✅ Added custom formation: ${formationName}`);
                return formationName;
            }
        } catch (error) {
            console.error('❌ Failed to add custom formation:', error);
        }
        return null;
    }
    
    // Enable custom auto mode with user settings
    enableCustomAutoMode() {
        if (this.autoMode.customFormations.length > 0) {
            this.autoMode.enableCustomMode();
            this.parameters.autoMode = true;
            this.controls.setParameter('autoMode', true);
            this.autoMode.activate(this.parameters);
            console.log(`🎭 Custom Auto Mode enabled with ${this.autoMode.customFormations.length} formations`);
            return true;
        } else {
            console.log('❌ No custom formations available. Add some first!');
            return false;
        }
    }
    
    // Clear all custom formations
    clearCustomFormations() {
        this.autoMode.clearCustomFormations();
        console.log('🧹 Cleared all custom formations');
    }
    
    // Show auto mode status
    getAutoModeStatus() {
        const status = this.autoMode.getStatus();
        console.log('🎭 Auto Mode Status:', status);
        return status;
    }
}

const simulation = new MurmurationSimulation();

window.murmurationSimulation = simulation;

// Global helper functions for easier interaction
window.addCustomFormation = (jsonString, name) => simulation.addToCustomAutoMode(jsonString, name);
window.enableCustomAutoMode = () => simulation.enableCustomAutoMode();
window.clearCustomFormations = () => simulation.clearCustomFormations();
window.getAutoModeStatus = () => simulation.getAutoModeStatus();
window.importConfig = (jsonString) => simulation.importConfiguration(jsonString);