import { Bird3D } from './bird-3d.js';
import { NoiseGenerator } from './noise.js';
import { Vector3 } from './vector3.js';

class Murmuration3D {
    constructor() {
        this.container = document.getElementById('canvas3d');
        this.birds = [];
        this.birdCount = 500;
        this.noise = new NoiseGenerator();
        
        this.parameters = {
            separation: 0.1,     // Moderate separation like 2D
            alignment: 0.005,   // Much lower to prevent X-axis following  
            cohesion: 0.002,     // Very light cohesion for loose groups
            speedMultiplier: 0.8,
            noiseIntensity: 0.6, // Moderate noise for organic movement
            visualRange: 40,     // Moderate visual range
            protectedRange: 12,  // Reasonable personal space
            maxSpeed: 3,
            minSpeed: 1,
            groupTension: 0.4,   // Moderate group tension
            centerAttraction: 0.0, // Distance-based center attraction
            centerMagnetism: 1.0,  // Magnetism strength of center point
            centerPoint: new THREE.Vector3(0, 0, 0), // Center attraction point
            showCenterPoint: true, // Show visual indicator
            groupCount: 1,         // Number of flocking groups (1-5)
            groupSeparation: 120,  // Distance between group centers
            creatureType: 'bird',  // 'bird' or 'fish'
            colorScheme: 'classic',
            autoRotate: true,
            cameraDistance: 500,
            cameraMode: 'free',     // 'free' or 'follow'
            followBirdId: 0,        // Which bird to follow
            followDistance: 20,     // Distance behind the bird
            followHeight: 5,        // Height above the bird
            steeringSmoothing: 0.95, // How smooth are directional changes (0.9-0.98)
            maxTurnRate: 1.0,       // Maximum turn rate multiplier (0.5-2.0)
            showBoundingBox: true,  // Show/hide the bounding box
            boundingWidth: 800,     // Bounding box width
            boundingHeight: 600,    // Bounding box height
            boundingDepth: 800,     // Bounding box depth
            dayNightMode: 'night'   // Day/night mode: 'night', 'day', 'dawn', 'dusk'
        };
        
        this.bounds = {
            width: this.parameters.boundingWidth - 30,  // With margin for bounce
            height: this.parameters.boundingHeight - 30,
            depth: this.parameters.boundingDepth - 30
        };
        
        this.isPaused = false;
        this.time = 0;
        this.frameCount = 0;
        
        // Multi-group system
        this.groupCenters = [];
        this.groupCenterMeshes = [];
        this.groupAssignments = []; // Which group each bird belongs to
        
        this.init();
        this.loadPresetsList();
    }
    
    init() {
        this.setupThreeJS();
        this.setupLighting();
        this.setupBoundingBox();
        this.setupBirds();
        this.setupControls();
        this.setupEventListeners();
        this.animate();
    }
    
    setupThreeJS() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x000814, 500, 2000);
        
        // Camera
        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.PerspectiveCamera(60, aspect, 1, 5000);
        this.camera.position.set(400, 300, 500);
        this.camera.lookAt(0, 0, 0);
        
        // Renderer
        this.renderer = new THREE.WebGLRenderer({ 
            antialias: true,
            alpha: false
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.setClearColor(0x000814, 1);
        
        this.container.appendChild(this.renderer.domElement);
        
        // Orbit Controls
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxDistance = 2000;
        this.controls.minDistance = 100;
        this.controls.target.set(0, 0, 0);
        
        // Stats
        this.stats = {
            drawCalls: 0,
            triangles: 0
        };
    }
    
    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
        this.scene.add(ambientLight);
        
        // Directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(200, 500, 200);
        directionalLight.castShadow = true;
        directionalLight.shadow.camera.left = -500;
        directionalLight.shadow.camera.right = 500;
        directionalLight.shadow.camera.top = 500;
        directionalLight.shadow.camera.bottom = -500;
        directionalLight.shadow.camera.near = 1;
        directionalLight.shadow.camera.far = 2000;
        this.scene.add(directionalLight);
        
        // Hemisphere light for sky/ground color
        const hemisphereLight = new THREE.HemisphereLight(0x8ecae6, 0x023047, 0.6);
        this.scene.add(hemisphereLight);
    }
    
    setupBoundingBox() {
        // Create wireframe box to visualize boundaries
        const boxGeometry = new THREE.BoxGeometry(
            this.parameters.boundingWidth, 
            this.parameters.boundingHeight, 
            this.parameters.boundingDepth
        );
        const boxMaterial = new THREE.LineBasicMaterial({ 
            color: 0x00ff00, 
            transparent: true, 
            opacity: 0.3 
        });
        this.boxWireframe = new THREE.LineSegments(
            new THREE.EdgesGeometry(boxGeometry), 
            boxMaterial
        );
        this.boxWireframe.visible = this.parameters.showBoundingBox;
        this.scene.add(this.boxWireframe);
        
        // Add coordinate axes for reference
        const axesHelper = new THREE.AxesHelper(200);
        this.scene.add(axesHelper);
        
        // Initialize empty group centers (will be populated after birds are created)
        this.groupCenters = [];
        this.groupCenterMeshes = [];
    }
    
    setupGroupCenters() {
        this.updateGroupConfiguration();
    }
    
    updateGroupConfiguration() {
        // Clear existing group centers
        this.clearGroupCenters();
        
        // Create new group centers based on count
        this.generateGroupCenters();
        
        // Assign birds to groups
        this.assignBirdsToGroups();
        
        // Create visual indicators
        this.createGroupVisuals();
    }
    
    clearGroupCenters() {
        // Remove old meshes from scene
        this.groupCenterMeshes.forEach(mesh => {
            this.scene.remove(mesh.sphere);
            this.scene.remove(mesh.glow);
        });
        this.groupCenterMeshes = [];
        this.groupCenters = [];
    }
    
    generateGroupCenters() {
        const count = this.parameters.groupCount;
        const separation = this.parameters.groupSeparation;
        
        if (count === 1) {
            // Single center at origin
            this.groupCenters.push(new THREE.Vector3(0, 0, 0));
        } else if (count === 2) {
            // Two centers on X axis
            this.groupCenters.push(new THREE.Vector3(-separation/2, 0, 0));
            this.groupCenters.push(new THREE.Vector3(separation/2, 0, 0));
        } else if (count === 3) {
            // Triangle formation
            const angle = (2 * Math.PI) / 3;
            for (let i = 0; i < 3; i++) {
                const x = Math.cos(i * angle) * separation/2;
                const z = Math.sin(i * angle) * separation/2;
                this.groupCenters.push(new THREE.Vector3(x, 0, z));
            }
        } else if (count === 4) {
            // Square formation
            this.groupCenters.push(new THREE.Vector3(-separation/2, 0, -separation/2));
            this.groupCenters.push(new THREE.Vector3(separation/2, 0, -separation/2));
            this.groupCenters.push(new THREE.Vector3(-separation/2, 0, separation/2));
            this.groupCenters.push(new THREE.Vector3(separation/2, 0, separation/2));
        } else { // 5 groups
            // Pentagon formation
            const angle = (2 * Math.PI) / 5;
            for (let i = 0; i < 5; i++) {
                const x = Math.cos(i * angle) * separation/2;
                const z = Math.sin(i * angle) * separation/2;
                this.groupCenters.push(new THREE.Vector3(x, 0, z));
            }
        }
    }
    
    createGroupVisuals() {
        const colors = [0xff6b35, 0x4ecdc4, 0x45b7d1, 0x96ceb4, 0xfeca57];
        
        this.groupCenters.forEach((center, index) => {
            const color = colors[index % colors.length];
            
            // Create main sphere
            const geometry = new THREE.SphereGeometry(6, 16, 16);
            const material = new THREE.MeshBasicMaterial({ 
                color: color,
                transparent: true,
                opacity: 0.8
            });
            const sphere = new THREE.Mesh(geometry, material);
            sphere.position.copy(center);
            
            // Create glow effect
            const glowGeometry = new THREE.SphereGeometry(10, 16, 16);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.3
            });
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            glow.position.copy(center);
            
            this.scene.add(sphere);
            this.scene.add(glow);
            
            this.groupCenterMeshes.push({ sphere, glow, color });
        });
        
        this.updateGroupVisibility();
    }
    
    updateGroupVisibility() {
        this.groupCenterMeshes.forEach(mesh => {
            mesh.sphere.visible = this.parameters.showCenterPoint;
            mesh.glow.visible = this.parameters.showCenterPoint;
        });
    }
    
    assignBirdsToGroups() {
        if (this.birds.length === 0) return;
        
        const groupCount = this.parameters.groupCount;
        this.groupAssignments = [];
        
        // Assign birds to groups evenly, but with some randomness for smooth transitions
        for (let i = 0; i < this.birds.length; i++) {
            // Base assignment: distribute evenly
            let groupIndex = i % groupCount;
            
            // Add some randomness to prevent rigid grid assignments
            if (Math.random() < 0.2) {
                groupIndex = Math.floor(Math.random() * groupCount);
            }
            
            this.groupAssignments[i] = groupIndex;
        }
    }
    
    createBirdGeometry() {
        const geometry = new THREE.ConeGeometry(2, 8, 4);
        geometry.rotateX(Math.PI / 2);
        return geometry;
    }
    
    createFishGeometry() {
        // Create fish-like shape using ellipsoid body + tail
        const fishGroup = new THREE.Group();
        
        // Main body - ellipsoid
        const bodyGeometry = new THREE.SphereGeometry(1.5, 8, 6);
        bodyGeometry.scale(1.2, 0.8, 2.5); // Make it fish-shaped (longer)
        const bodyMaterial = new THREE.MeshPhongMaterial({ color: 0xffffff });
        const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        fishGroup.add(bodyMesh);
        
        // Tail fin
        const tailGeometry = new THREE.ConeGeometry(1.2, 1.5, 3);
        tailGeometry.rotateX(Math.PI / 2);
        const tailMaterial = new THREE.MeshPhongMaterial({ color: 0xffffff });
        const tailMesh = new THREE.Mesh(tailGeometry, tailMaterial);
        tailMesh.position.z = -2.5;
        fishGroup.add(tailMesh);
        
        // Small dorsal fin
        const dorsalGeometry = new THREE.ConeGeometry(0.5, 1, 3);
        dorsalGeometry.rotateZ(Math.PI / 2);
        const dorsalMaterial = new THREE.MeshPhongMaterial({ color: 0xffffff });
        const dorsalMesh = new THREE.Mesh(dorsalGeometry, dorsalMaterial);
        dorsalMesh.position.y = 1;
        dorsalMesh.position.z = 0.5;
        fishGroup.add(dorsalMesh);
        
        return fishGroup;
    }
    
    createBaseMaterial() {
        return new THREE.MeshPhongMaterial({
            color: 0xffffff,
            shininess: 30,
            specular: 0x222222
        });
    }
    
    setupBirds() {
        // Create geometry based on creature type
        const geometry = this.parameters.creatureType === 'fish' ? 
            this.createFishGeometry() : this.createBirdGeometry();
        
        // Base material
        const baseMaterial = this.createBaseMaterial();
        
        // Create birds in box distribution
        for (let i = 0; i < this.birdCount; i++) {
            const x = (Math.random() - 0.5) * this.bounds.width;
            const y = (Math.random() - 0.5) * this.bounds.height;
            const z = (Math.random() - 0.5) * this.bounds.depth;
            
            const bird = new Bird3D(x, y, z, i, geometry, baseMaterial, this.parameters.creatureType);
            this.birds.push(bird);
            this.scene.add(bird.mesh);
        }
        
        // Setup group centers and assign birds after creation
        this.updateGroupConfiguration();
    }
    
    setupControls() {
        // Bird count
        const birdCountSlider = document.getElementById('birdCount');
        const birdCountValue = document.getElementById('birdCountValue');
        if (birdCountSlider) {
            birdCountSlider.addEventListener('input', (e) => {
                const newCount = parseInt(e.target.value);
                birdCountValue.textContent = newCount;
                this.updateBirdCount(newCount);
            });
        }
        
        // Flocking parameters
        ['separation', 'alignment', 'cohesion'].forEach(param => {
            const slider = document.getElementById(param);
            const value = document.getElementById(param + 'Value');
            if (slider) {
                slider.addEventListener('input', (e) => {
                    const val = parseFloat(e.target.value);
                    value.textContent = val.toFixed(3);
                    this.parameters[param] = val;
                });
            }
        });
        
        // Bounding box controls
        const showBoundingBoxCheck = document.getElementById('showBoundingBox');
        if (showBoundingBoxCheck) {
            showBoundingBoxCheck.addEventListener('change', (e) => {
                this.parameters.showBoundingBox = e.target.checked;
                if (this.boxWireframe) {
                    this.boxWireframe.visible = this.parameters.showBoundingBox;
                }
            });
        }
        
        ['boundingWidth', 'boundingHeight', 'boundingDepth'].forEach(param => {
            const slider = document.getElementById(param);
            const value = document.getElementById(param + 'Value');
            if (slider && value) {
                slider.addEventListener('input', (e) => {
                    const val = parseInt(e.target.value);
                    value.textContent = val;
                    this.parameters[param] = val;
                    this.updateBoundingBox();
                });
            }
        });
        
        // Behavior parameters - only setup if both slider and value display exist
        ['speedMultiplier', 'noiseIntensity', 'visualRange', 'groupTension', 'centerAttraction', 'centerMagnetism', 'groupSeparation', 'followDistance', 'followHeight'].forEach(param => {
            const slider = document.getElementById(param);
            const value = document.getElementById(param + 'Value');
            if (slider && value) {
                slider.addEventListener('input', (e) => {
                    const val = parseFloat(e.target.value);
                    if (param === 'speedMultiplier') {
                        value.textContent = val.toFixed(1);
                    } else if (param === 'visualRange') {
                        value.textContent = val.toString();
                    } else {
                        value.textContent = val.toFixed(2);
                    }
                    this.parameters[param] = val;
                });
            } else if (!slider) {
                console.log(`⚠️ Slider '${param}' not found in HTML - using default value`);
            }
        });
        
        // Group count slider (special handling) - optional
        const groupCountSlider = document.getElementById('groupCount');
        const groupCountValue = document.getElementById('groupCountValue');
        if (groupCountSlider && groupCountValue) {
            groupCountSlider.addEventListener('input', (e) => {
                const newCount = parseInt(e.target.value);
                groupCountValue.textContent = newCount;
                this.parameters.groupCount = newCount;
                // Update group configuration without restarting animation
                this.updateGroupConfiguration();
                console.log(`🎯 Changed to ${newCount} group(s)`);
            });
        }
        
        // Day/night mode dropdown
        const dayNightModeSelect = document.getElementById('dayNightMode');
        if (dayNightModeSelect) {
            dayNightModeSelect.value = this.parameters.dayNightMode;
            dayNightModeSelect.addEventListener('change', (e) => {
                this.parameters.dayNightMode = e.target.value;
                this.updateEnvironment();
                console.log(`🌍 Changed environment to: ${this.parameters.dayNightMode}`);
            });
        }
        
        // Creature type dropdown
        const creatureTypeSelect = document.getElementById('creatureType');
        if (creatureTypeSelect) {
            creatureTypeSelect.value = this.parameters.creatureType;
            creatureTypeSelect.addEventListener('change', (e) => {
                this.parameters.creatureType = e.target.value;
                
                // Set appropriate default color scheme
                if (this.parameters.creatureType === 'fish') {
                    this.parameters.colorScheme = 'tropical';
                } else {
                    this.parameters.colorScheme = 'classic';
                }
                
                // Update color scheme dropdown
                const colorSchemeSelect = document.getElementById('colorScheme');
                if (colorSchemeSelect) {
                    colorSchemeSelect.value = this.parameters.colorScheme;
                }
                
                console.log(`🐟 Switched to ${this.parameters.creatureType} mode with ${this.parameters.colorScheme} colors`);
                this.recreateCreatures();
            });
        }
        
        // Color scheme dropdown
        const colorSchemeSelect = document.getElementById('colorScheme');
        if (colorSchemeSelect) {
            colorSchemeSelect.value = this.parameters.colorScheme;
            colorSchemeSelect.addEventListener('change', (e) => {
                this.parameters.colorScheme = e.target.value;
                console.log(`🎨 Changed color scheme to: ${this.parameters.colorScheme}`);
            });
        }
        
        // Camera mode dropdown
        const cameraModeSelect = document.getElementById('cameraMode');
        if (cameraModeSelect) {
            cameraModeSelect.value = this.parameters.cameraMode;
            cameraModeSelect.addEventListener('change', (e) => {
                this.parameters.cameraMode = e.target.value;
                if (this.parameters.cameraMode === 'free') {
                    this.controls.enabled = true;
                    console.log('📷 Switched to FREE CAMERA mode - use mouse to control');
                } else {
                    console.log(`🦅 Switched to BIRD'S EYE VIEW - following bird ${this.parameters.followBirdId}`);
                }
            });
        }
        
        // Follow bird ID slider
        const followBirdIdSlider = document.getElementById('followBirdId');
        const followBirdIdValue = document.getElementById('followBirdIdValue');
        if (followBirdIdSlider && followBirdIdValue) {
            followBirdIdSlider.max = Math.max(0, this.birdCount - 1);
            followBirdIdSlider.addEventListener('input', (e) => {
                this.parameters.followBirdId = parseInt(e.target.value);
                followBirdIdValue.textContent = this.parameters.followBirdId;
                if (this.parameters.cameraMode === 'follow') {
                    console.log(`🎯 Now following bird ${this.parameters.followBirdId}`);
                }
            });
        }
        
        // Bird navigation buttons
        const nextBirdBtn = document.getElementById('nextBirdBtn');
        const prevBirdBtn = document.getElementById('prevBirdBtn');
        
        if (nextBirdBtn) {
            nextBirdBtn.addEventListener('click', () => {
                this.selectNextBird();
                // Update UI
                if (followBirdIdSlider) followBirdIdSlider.value = this.parameters.followBirdId;
                if (followBirdIdValue) followBirdIdValue.textContent = this.parameters.followBirdId;
            });
        }
        
        if (prevBirdBtn) {
            prevBirdBtn.addEventListener('click', () => {
                this.selectPreviousBird();
                // Update UI
                if (followBirdIdSlider) followBirdIdSlider.value = this.parameters.followBirdId;
                if (followBirdIdValue) followBirdIdValue.textContent = this.parameters.followBirdId;
            });
        }
        
        // Camera controls
        const autoRotate = document.getElementById('autoRotate');
        if (autoRotate) {
            autoRotate.addEventListener('change', (e) => {
                this.parameters.autoRotate = e.target.checked;
                this.controls.autoRotate = e.target.checked;
                this.controls.autoRotateSpeed = 0.5;
            });
        }
        
        const cameraDistance = document.getElementById('cameraDistance');
        const cameraDistanceValue = document.getElementById('cameraDistanceValue');
        if (cameraDistance) {
            cameraDistance.addEventListener('input', (e) => {
                const distance = parseInt(e.target.value);
                cameraDistanceValue.textContent = distance;
                this.parameters.cameraDistance = distance;
                this.updateCameraDistance(distance);
            });
        }
        
        // Settings buttons
        const savePresetBtn = document.getElementById('savePresetBtn');
        const loadPresetBtn = document.getElementById('loadPresetBtn');
        const deletePresetBtn = document.getElementById('deletePresetBtn');
        const presetNameInput = document.getElementById('presetName');
        const savedPresetsSelect = document.getElementById('savedPresets');
        
        if (savePresetBtn) {
            savePresetBtn.addEventListener('click', () => {
                const name = presetNameInput ? presetNameInput.value : '';
                this.savePreset(name);
            });
        }
        
        if (loadPresetBtn) {
            loadPresetBtn.addEventListener('click', () => {
                const name = savedPresetsSelect ? savedPresetsSelect.value : '';
                if (name) {
                    this.loadPreset(name);
                } else {
                    alert('Please select a preset to load');
                }
            });
        }
        
        if (deletePresetBtn) {
            deletePresetBtn.addEventListener('click', () => {
                const name = savedPresetsSelect ? savedPresetsSelect.value : '';
                if (name) {
                    this.deletePreset(name);
                } else {
                    alert('Please select a preset to delete');
                }
            });
        }
        
        // Allow saving with Enter key
        if (presetNameInput) {
            presetNameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.savePreset(presetNameInput.value);
                }
            });
        }
        
        // Reset button
        const resetBtn = document.getElementById('resetBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.resetSimulation();
            });
        }
        
        // Setup accordion functionality
        this.setupAccordions();
    }
    
    setupAccordions() {
        const accordionHeaders = document.querySelectorAll('.accordion-header');
        
        accordionHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const content = header.nextElementSibling;
                const isActive = header.classList.contains('active');
                
                // Toggle current accordion
                header.classList.toggle('active');
                content.classList.toggle('active');
                
                console.log(`🎛️ ${isActive ? 'Collapsed' : 'Expanded'} ${header.textContent.trim()}`);
            });
        });
    }
    
    setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            // Don't trigger shortcuts if user is typing in an input field
            if (e.target.tagName === 'INPUT' || 
                e.target.tagName === 'TEXTAREA' || 
                e.target.tagName === 'SELECT') {
                return;
            }
            
            switch(e.key.toLowerCase()) {
                case 'h':
                    this.toggleControlPanel();
                    break;
                case 'f':
                    this.toggleFullscreen();
                    break;
                case ' ':
                    e.preventDefault();
                    this.togglePause();
                    break;
                case 's':
                    this.toggleStats();
                    break;
                case 'c':
                    this.toggleCenterAttraction();
                    break;
                case 'v':
                    this.toggleCenterPointVisibility();
                    break;
                case 'm':
                    this.switchCreatureType();
                    break;
                case 'b':
                    this.switchCameraMode();
                    break;
                case 'n':
                    this.selectNextBird();
                    break;
                case 'p':
                    this.selectPreviousBird();
                    break;
            }
        });
        
        // Window resize
        window.addEventListener('resize', () => {
            this.onWindowResize();
        });
    }
    
    updateBirdCount(newCount) {
        const birdGeometry = new THREE.ConeGeometry(2, 8, 4);
        birdGeometry.rotateX(Math.PI / 2);
        
        const birdMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            shininess: 30,
            specular: 0x222222
        });
        
        // Remove excess birds
        while (this.birds.length > newCount) {
            const bird = this.birds.pop();
            this.scene.remove(bird.mesh);
            bird.mesh.geometry.dispose();
            bird.mesh.material.dispose();
        }
        
        // Add new birds in box distribution
        while (this.birds.length < newCount) {
            const x = (Math.random() - 0.5) * this.bounds.width;
            const y = (Math.random() - 0.5) * this.bounds.height;
            const z = (Math.random() - 0.5) * this.bounds.depth;
            
            const bird = new Bird3D(x, y, z, this.birds.length, birdGeometry, birdMaterial);
            this.birds.push(bird);
            this.scene.add(bird.mesh);
        }
        
        this.birdCount = newCount;
    }
    
    updateCameraDistance(distance) {
        const direction = new THREE.Vector3();
        direction.subVectors(this.camera.position, this.controls.target);
        direction.normalize();
        direction.multiplyScalar(distance);
        this.camera.position.copy(this.controls.target).add(direction);
    }
    
    resetSimulation() {
        // Reset bird positions in box distribution
        for (let bird of this.birds) {
            bird.position.x = (Math.random() - 0.5) * this.bounds.width;
            bird.position.y = (Math.random() - 0.5) * this.bounds.height;
            bird.position.z = (Math.random() - 0.5) * this.bounds.depth;
            
            bird.velocity.set(
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4
            );
            
            bird.acceleration.set(0, 0, 0);
            bird.stress = 0;
            bird.energy = 1;
        }
    }
    
    update() {
        if (this.isPaused) return;
        
        this.time += 16; // Approx 60fps
        
        // Update neighbor lists for all birds
        for (let bird of this.birds) {
            bird.findNeighbors(this.birds, this.parameters);
        }
        
        // Occasionally trigger behavior changes in random birds (social catalysts)
        if (this.frameCount % 180 === 0) { // Every 3 seconds
            this.triggerSocialEvents();
        }
        
        // Update bird positions and behaviors  
        this.parameters.frameCount = this.frameCount; // Pass frame count for debugging
        this.parameters.groupAssignments = this.groupAssignments;
        this.parameters.groupCenters = this.groupCenters;
        for (let bird of this.birds) {
            bird.update(this.parameters, this.noise, this.time, this.bounds);
        }
        
        // Debug logging every 60 frames (1 second)
        if (this.frameCount % 60 === 0) {
            let insideCount = 0;
            let outsideCount = 0;
            let farthest = 0;
            let farthestBird = null;
            
            for (let bird of this.birds) {
                const distance = Math.sqrt(
                    bird.position.x * bird.position.x + 
                    bird.position.y * bird.position.y + 
                    bird.position.z * bird.position.z
                );
                
                if (distance > farthest) {
                    farthest = distance;
                    farthestBird = bird;
                }
                
                const halfW = this.bounds.width / 2;
                const halfH = this.bounds.height / 2;
                const halfD = this.bounds.depth / 2;
                
                if (Math.abs(bird.position.x) <= halfW && 
                    Math.abs(bird.position.y) <= halfH && 
                    Math.abs(bird.position.z) <= halfD) {
                    insideCount++;
                } else {
                    outsideCount++;
                }
            }
            
            console.log(`Frame ${this.frameCount}: Inside box: ${insideCount}, Outside: ${outsideCount}, Farthest: ${farthest.toFixed(1)} units, Total birds: ${this.birds.length}`);
            
            // Debug clustering - find center of mass and check for bottom-left bias
            let centerOfMass = {x: 0, y: 0, z: 0};
            let noiseSum = {x: 0, y: 0, z: 0};
            let noiseCount = 0;
            
            for (let bird of this.birds) {
                centerOfMass.x += bird.position.x;
                centerOfMass.y += bird.position.y;
                centerOfMass.z += bird.position.z;
                
                // Sample noise bias (check a few birds)
                if (bird.id < 10 && this.parameters.noiseIntensity > 0) {
                    const noiseForce = bird.applyNoise(this.noise, this.parameters, this.time);
                    noiseSum.x += noiseForce.x;
                    noiseSum.y += noiseForce.y;
                    noiseSum.z += noiseForce.z;
                    noiseCount++;
                }
            }
            centerOfMass.x /= this.birds.length;
            centerOfMass.y /= this.birds.length;
            centerOfMass.z /= this.birds.length;
            
            // Check for noise bias
            if (noiseCount > 0 && this.parameters.noiseIntensity > 0) {
                const avgNoise = {
                    x: noiseSum.x / noiseCount,
                    y: noiseSum.y / noiseCount, 
                    z: noiseSum.z / noiseCount
                };
                console.log(`🎯 Frame ${this.frameCount}: Center of mass: (${centerOfMass.x.toFixed(1)}, ${centerOfMass.y.toFixed(1)}, ${centerOfMass.z.toFixed(1)})`);
                console.log(`🌪️ Average noise bias: (${avgNoise.x.toFixed(3)}, ${avgNoise.y.toFixed(3)}, ${avgNoise.z.toFixed(3)}) - should be ~0`);
                
                // Alert if significant bias detected
                const biasMagnitude = Math.sqrt(avgNoise.x*avgNoise.x + avgNoise.y*avgNoise.y + avgNoise.z*avgNoise.z);
                if (biasMagnitude > 0.1) {
                    console.log(`⚠️ NOISE BIAS DETECTED! Magnitude: ${biasMagnitude.toFixed(3)} - this explains bottom-left attraction`);
                }
            }
            
            // Simplified clustering detection
            if (farthest < 150) {
                let xSpread = 0, ySpread = 0, zSpread = 0;
                for (let bird of this.birds) {
                    const dx = bird.position.x - centerOfMass.x;
                    const dy = bird.position.y - centerOfMass.y;  
                    const dz = bird.position.z - centerOfMass.z;
                    xSpread = Math.max(xSpread, Math.abs(dx));
                    ySpread = Math.max(ySpread, Math.abs(dy));
                    zSpread = Math.max(zSpread, Math.abs(dz));
                }
                
                const maxSpread = Math.max(xSpread, ySpread, zSpread);
                const minSpread = Math.min(xSpread, ySpread, zSpread);
                if (maxSpread > minSpread * 3) {
                    console.log(`F${this.frameCount}: CYLINDER at (${centerOfMass.x.toFixed(0)}, ${centerOfMass.y.toFixed(0)}, ${centerOfMass.z.toFixed(0)}) spread[${xSpread.toFixed(0)}, ${ySpread.toFixed(0)}, ${zSpread.toFixed(0)}] ratio:${(maxSpread/minSpread).toFixed(1)}`);
                }
            }
            
            if (farthestBird && farthest > 600) {
                console.log('Farthest bird:', {
                    id: farthestBird.id,
                    position: farthestBird.position,
                    velocity: farthestBird.velocity,
                    distance: farthest
                });
            }
            
            // Check for NaN or infinite values
            let nanCount = 0;
            let firstNaNBird = null;
            for (let bird of this.birds) {
                if (isNaN(bird.position.x) || isNaN(bird.position.y) || isNaN(bird.position.z) ||
                    !isFinite(bird.position.x) || !isFinite(bird.position.y) || !isFinite(bird.position.z)) {
                    nanCount++;
                    if (!firstNaNBird) {
                        firstNaNBird = bird;
                    }
                }
            }
            if (nanCount > 0) {
                console.log(`WARNING: ${nanCount} birds have NaN/Infinite positions!`);
                if (firstNaNBird) {
                    console.log('First NaN bird:', {
                        id: firstNaNBird.id,
                        position: {x: firstNaNBird.position.x, y: firstNaNBird.position.y, z: firstNaNBird.position.z},
                        velocity: {x: firstNaNBird.velocity.x, y: firstNaNBird.velocity.y, z: firstNaNBird.velocity.z},
                        positionIsNaN: {
                            x: isNaN(firstNaNBird.position.x),
                            y: isNaN(firstNaNBird.position.y), 
                            z: isNaN(firstNaNBird.position.z)
                        }
                    });
                }
            }
        }
        
        // Update group center animations
        if (this.parameters.showCenterPoint) {
            this.groupCenterMeshes.forEach((mesh, index) => {
                const phase = index * 0.5; // Different phase for each group
                mesh.glow.material.opacity = 0.2 + Math.sin(this.time * 0.003 + phase) * 0.1;
                mesh.glow.scale.setScalar(1 + Math.sin(this.time * 0.004 + phase) * 0.1);
            });
        }
        
        // Update camera based on mode
        if (this.parameters.cameraMode === 'follow') {
            this.updateFollowCamera();
        } else {
            // Update camera controls for free mode
            this.controls.update();
        }
        
        // Update stats
        this.updateStats();
    }
    
    updateStats() {
        // Update FPS
        this.frameCount++;
        if (this.frameCount % 30 === 0) {
            const fps = Math.round(1000 / (16)); // Simplified FPS calculation
            const fpsElement = document.getElementById('fps');
            const fpsStatElement = document.getElementById('fpsStat');
            if (fpsElement) fpsElement.textContent = fps;
            if (fpsStatElement) fpsStatElement.textContent = fps;
        }
        
        // Update bird count
        const birdCountStat = document.getElementById('birdCountStat');
        if (birdCountStat) {
            birdCountStat.textContent = this.birds.length;
        }
        
        // Update draw calls
        const drawCallsElement = document.getElementById('drawCalls');
        if (drawCallsElement && this.renderer.info) {
            drawCallsElement.textContent = this.renderer.info.render.calls;
        }
    }
    
    render() {
        this.renderer.render(this.scene, this.camera);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.update();
        this.render();
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    toggleControlPanel() {
        const controls = document.getElementById('controls');
        const leftControls = document.getElementById('leftControls');
        if (controls) {
            controls.classList.toggle('hidden');
        }
        if (leftControls) {
            leftControls.classList.toggle('hidden');
        }
    }
    
    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }
    
    togglePause() {
        this.isPaused = !this.isPaused;
    }
    
    toggleStats() {
        const stats = document.getElementById('stats');
        if (stats) {
            stats.style.display = stats.style.display === 'none' ? 'block' : 'none';
        }
    }
    
    toggleCenterAttraction() {
        if (this.parameters.centerAttraction <= 0) {
            this.parameters.centerAttraction = 0.05;
            console.log('🧲 Center attraction ON (0.05)');
        } else {
            this.parameters.centerAttraction = 0;
            console.log('🧲 Center attraction OFF');
        }
        
        // Update slider if it exists
        const slider = document.getElementById('centerAttraction');
        const value = document.getElementById('centerAttractionValue');
        if (slider) {
            slider.value = this.parameters.centerAttraction;
            if (value) value.textContent = this.parameters.centerAttraction.toFixed(2);
        }
    }
    
    toggleCenterPointVisibility() {
        this.parameters.showCenterPoint = !this.parameters.showCenterPoint;
        this.updateGroupVisibility();
        console.log(`👁️ Group centers visibility: ${this.parameters.showCenterPoint ? 'ON' : 'OFF'}`);
    }
    
    switchCreatureType() {
        // Toggle between bird and fish
        this.parameters.creatureType = this.parameters.creatureType === 'bird' ? 'fish' : 'bird';
        
        // Set appropriate color scheme for creature type
        if (this.parameters.creatureType === 'fish') {
            this.parameters.colorScheme = 'tropical';
        } else {
            this.parameters.colorScheme = 'classic';
        }
        
        console.log(`🐟 Switched to ${this.parameters.creatureType} mode with ${this.parameters.colorScheme} colors`);
        
        // Recreate all creatures with new geometry
        this.recreateCreatures();
    }
    
    recreateCreatures() {
        // Remove old creatures from scene
        this.birds.forEach(bird => {
            this.scene.remove(bird.mesh);
            if (bird.mesh.geometry) bird.mesh.geometry.dispose();
            if (bird.mesh.material) bird.mesh.material.dispose();
        });
        
        // Clear birds array
        this.birds = [];
        
        // Recreate with new geometry
        this.setupBirds();
    }
    
    // Social Dynamics
    triggerSocialEvents() {
        if (this.birds.length === 0) return;
        
        // Randomly trigger different types of social events
        const eventType = Math.random();
        
        if (eventType < 0.3) {
            // Excitement wave - some birds get excited
            this.triggerExcitementWave();
        } else if (eventType < 0.6) {
            // Exploration urge - some birds want to explore
            this.triggerExplorationUrge();
        } else if (eventType < 0.9) {
            // Grouping instinct - some birds want to stick together
            this.triggerGroupingInstinct();
        }
        // 10% chance of no event (natural calm periods)
    }
    
    triggerExcitementWave() {
        // Pick 1-5 random birds to become excited
        const numInitiators = Math.floor(Math.random() * 5) + 1;
        const initiators = [];
        
        for (let i = 0; i < numInitiators; i++) {
            const randomBird = this.birds[Math.floor(Math.random() * this.birds.length)];
            if (!initiators.includes(randomBird)) {
                initiators.push(randomBird);
                randomBird.behaviorState.excitement = Math.min(1, randomBird.behaviorState.excitement + 0.4 + Math.random() * 0.4);
                randomBird.behaviorState.lastStateChange = this.time;
            }
        }
        
        console.log(`⚡ Excitement wave started by ${initiators.length} birds`);
    }
    
    triggerExplorationUrge() {
        // Pick 1-3 random birds to become exploratory
        const numExplorers = Math.floor(Math.random() * 3) + 1;
        
        for (let i = 0; i < numExplorers; i++) {
            const randomBird = this.birds[Math.floor(Math.random() * this.birds.length)];
            randomBird.behaviorState.explorationUrge = Math.min(1, randomBird.behaviorState.explorationUrge + 0.5 + Math.random() * 0.3);
            randomBird.behaviorState.lastStateChange = this.time;
        }
        
        console.log(`🔍 Exploration urge triggered in ${numExplorers} birds`);
    }
    
    triggerGroupingInstinct() {
        // Pick 2-8 random birds to become more social
        const numGroupers = Math.floor(Math.random() * 7) + 2;
        
        for (let i = 0; i < numGroupers; i++) {
            const randomBird = this.birds[Math.floor(Math.random() * this.birds.length)];
            randomBird.behaviorState.groupiness = Math.min(1, randomBird.behaviorState.groupiness + 0.3 + Math.random() * 0.4);
            randomBird.behaviorState.followStrength = Math.min(1, randomBird.behaviorState.followStrength + 0.2 + Math.random() * 0.3);
            randomBird.behaviorState.lastStateChange = this.time;
        }
        
        console.log(`🤝 Grouping instinct triggered in ${numGroupers} birds`);
    }
    
    // Camera Management
    updateFollowCamera() {
        if (!this.birds || this.birds.length === 0) return;
        
        const followBird = this.birds[this.parameters.followBirdId] || this.birds[0];
        if (!followBird) return;
        
        // Get bird's position and velocity for direction
        const birdPos = followBird.position;
        const birdVel = followBird.velocity.clone().normalize();
        
        // Position camera behind and slightly above the bird
        const cameraOffset = birdVel.clone().multiplyScalar(-this.parameters.followDistance);
        cameraOffset.y += this.parameters.followHeight;
        
        const cameraPos = birdPos.clone().add(cameraOffset);
        
        // Look ahead of the bird in its direction of travel
        const lookAhead = birdPos.clone().add(birdVel.clone().multiplyScalar(30));
        
        // Smooth camera movement
        this.camera.position.lerp(
            new THREE.Vector3(cameraPos.x, cameraPos.y, cameraPos.z), 
            0.1
        );
        
        // Smooth camera looking
        this.camera.lookAt(lookAhead.x, lookAhead.y, lookAhead.z);
        
        // Disable orbit controls in follow mode
        this.controls.enabled = false;
    }
    
    switchCameraMode() {
        this.parameters.cameraMode = this.parameters.cameraMode === 'free' ? 'follow' : 'free';
        
        if (this.parameters.cameraMode === 'free') {
            // Re-enable orbit controls
            this.controls.enabled = true;
            console.log('📷 Switched to FREE CAMERA mode - use mouse to control');
        } else {
            // Start following a bird
            console.log(`🦅 Switched to BIRD'S EYE VIEW - following bird ${this.parameters.followBirdId}`);
        }
    }
    
    selectNextBird() {
        if (this.birds.length === 0) return;
        
        this.parameters.followBirdId = (this.parameters.followBirdId + 1) % this.birds.length;
        console.log(`🎯 Now following bird ${this.parameters.followBirdId}`);
    }
    
    selectPreviousBird() {
        if (this.birds.length === 0) return;
        
        this.parameters.followBirdId = this.parameters.followBirdId === 0 ? 
            this.birds.length - 1 : this.parameters.followBirdId - 1;
        console.log(`🎯 Now following bird ${this.parameters.followBirdId}`);
    }
    
    updateBoundingBox() {
        // Remove old bounding box
        if (this.boxWireframe) {
            this.scene.remove(this.boxWireframe);
            this.boxWireframe.geometry.dispose();
            this.boxWireframe.material.dispose();
        }
        
        // Update bounds with margin
        this.bounds.width = this.parameters.boundingWidth - 30;
        this.bounds.height = this.parameters.boundingHeight - 30;
        this.bounds.depth = this.parameters.boundingDepth - 30;
        
        // Create new bounding box
        const boxGeometry = new THREE.BoxGeometry(
            this.parameters.boundingWidth,
            this.parameters.boundingHeight,
            this.parameters.boundingDepth
        );
        const boxMaterial = new THREE.LineBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.3
        });
        this.boxWireframe = new THREE.LineSegments(
            new THREE.EdgesGeometry(boxGeometry),
            boxMaterial
        );
        this.boxWireframe.visible = this.parameters.showBoundingBox;
        this.scene.add(this.boxWireframe);
    }
    
    // Settings Management
    savePreset(name) {
        if (!name || name.trim() === '') {
            alert('Please enter a preset name');
            return;
        }
        
        const settings = {
            // Flocking parameters
            separation: this.parameters.separation,
            alignment: this.parameters.alignment,
            cohesion: this.parameters.cohesion,
            speedMultiplier: this.parameters.speedMultiplier,
            noiseIntensity: this.parameters.noiseIntensity,
            visualRange: this.parameters.visualRange,
            protectedRange: this.parameters.protectedRange,
            groupTension: this.parameters.groupTension,
            
            // Center attraction
            centerAttraction: this.parameters.centerAttraction,
            centerMagnetism: this.parameters.centerMagnetism,
            
            // Appearance
            creatureType: this.parameters.creatureType,
            colorScheme: this.parameters.colorScheme,
            
            // Groups
            groupCount: this.parameters.groupCount,
            groupSeparation: this.parameters.groupSeparation,
            
            // Camera
            autoRotate: this.parameters.autoRotate,
            cameraDistance: this.parameters.cameraDistance,
            cameraMode: this.parameters.cameraMode,
            followBirdId: this.parameters.followBirdId,
            followDistance: this.parameters.followDistance,
            followHeight: this.parameters.followHeight,
            
            // Steering (new parameters)
            steeringSmoothing: this.parameters.steeringSmoothing,
            maxTurnRate: this.parameters.maxTurnRate,
            
            // Bounding box
            showBoundingBox: this.parameters.showBoundingBox,
            boundingWidth: this.parameters.boundingWidth,
            boundingHeight: this.parameters.boundingHeight,
            boundingDepth: this.parameters.boundingDepth,
            
            // Environment
            dayNightMode: this.parameters.dayNightMode,
            
            // Visual/UI settings
            showCenterPoint: this.parameters.showCenterPoint,
            
            // Population
            birdCount: this.birdCount,
            
            // Metadata
            savedAt: new Date().toISOString(),
            version: '1.0'
        };
        
        // Save to localStorage
        const presets = this.getStoredPresets();
        presets[name.trim()] = settings;
        localStorage.setItem('murmuration3d_presets', JSON.stringify(presets));
        
        console.log(`💾 Saved preset: "${name}"`);
        this.loadPresetsList();
        
        // Clear the input
        const presetNameInput = document.getElementById('presetName');
        if (presetNameInput) presetNameInput.value = '';
    }
    
    loadPreset(name) {
        const presets = this.getStoredPresets();
        const settings = presets[name];
        
        if (!settings) {
            alert(`Preset "${name}" not found`);
            return;
        }
        
        // Store old values to check if recreation is needed
        const oldBirdCount = this.birdCount;
        const oldCreatureType = this.parameters.creatureType;
        
        // Apply settings
        Object.assign(this.parameters, settings);
        this.birdCount = settings.birdCount || 500;
        
        // Update UI elements
        this.updateUIFromSettings();
        
        // Only recreate creatures if bird count or creature type changed
        if (this.birdCount !== oldBirdCount || this.parameters.creatureType !== oldCreatureType) {
            this.recreateCreatures();
        }
        
        // Always update group configuration and camera (these don't reset positions)
        this.updateGroupConfiguration();
        this.updateCameraDistance(this.parameters.cameraDistance);
        
        console.log(`📂 Loaded preset: "${name}"`);
    }
    
    deletePreset(name) {
        if (!name) return;
        
        if (confirm(`Are you sure you want to delete preset "${name}"?`)) {
            const presets = this.getStoredPresets();
            delete presets[name];
            localStorage.setItem('murmuration3d_presets', JSON.stringify(presets));
            
            console.log(`🗑️ Deleted preset: "${name}"`);
            this.loadPresetsList();
        }
    }
    
    getStoredPresets() {
        const stored = localStorage.getItem('murmuration3d_presets');
        return stored ? JSON.parse(stored) : {};
    }
    
    loadPresetsList() {
        const presets = this.getStoredPresets();
        const select = document.getElementById('savedPresets');
        
        if (select) {
            // Clear existing options except the first one
            select.innerHTML = '<option value="">-- Select a preset --</option>';
            
            // Add presets
            Object.keys(presets).sort().forEach(name => {
                const option = document.createElement('option');
                option.value = name;
                option.textContent = name;
                select.appendChild(option);
            });
        }
    }
    
    updateUIFromSettings() {
        // Update all sliders and controls to match current parameters
        const updateSlider = (id, value) => {
            const slider = document.getElementById(id);
            const valueDisplay = document.getElementById(id + 'Value');
            if (slider) {
                slider.value = value;
                if (valueDisplay) {
                    if (id === 'speedMultiplier') {
                        valueDisplay.textContent = value.toFixed(1);
                    } else if (id === 'visualRange' || id === 'groupCount' || id === 'cameraDistance' || id === 'birdCount' || id === 'groupSeparation') {
                        valueDisplay.textContent = value.toString();
                    } else {
                        valueDisplay.textContent = value.toFixed(2);
                    }
                }
            }
        };
        
        // Update sliders
        updateSlider('separation', this.parameters.separation);
        updateSlider('alignment', this.parameters.alignment);
        updateSlider('cohesion', this.parameters.cohesion);
        updateSlider('speedMultiplier', this.parameters.speedMultiplier);
        updateSlider('noiseIntensity', this.parameters.noiseIntensity);
        updateSlider('visualRange', this.parameters.visualRange);
        updateSlider('groupTension', this.parameters.groupTension);
        updateSlider('centerAttraction', this.parameters.centerAttraction);
        updateSlider('centerMagnetism', this.parameters.centerMagnetism);
        updateSlider('groupCount', this.parameters.groupCount);
        updateSlider('groupSeparation', this.parameters.groupSeparation);
        updateSlider('cameraDistance', this.parameters.cameraDistance);
        updateSlider('birdCount', this.birdCount);
        updateSlider('followDistance', this.parameters.followDistance);
        updateSlider('followHeight', this.parameters.followHeight);
        updateSlider('followBirdId', this.parameters.followBirdId);
        updateSlider('steeringSmoothing', this.parameters.steeringSmoothing);
        updateSlider('maxTurnRate', this.parameters.maxTurnRate);
        updateSlider('boundingWidth', this.parameters.boundingWidth);
        updateSlider('boundingHeight', this.parameters.boundingHeight);
        updateSlider('boundingDepth', this.parameters.boundingDepth);
        
        // Update dropdowns
        const creatureSelect = document.getElementById('creatureType');
        if (creatureSelect) creatureSelect.value = this.parameters.creatureType;
        
        const colorSelect = document.getElementById('colorScheme');
        if (colorSelect) colorSelect.value = this.parameters.colorScheme;
        
        const cameraModeSelect = document.getElementById('cameraMode');
        if (cameraModeSelect) cameraModeSelect.value = this.parameters.cameraMode;
        
        const dayNightModeSelect = document.getElementById('dayNightMode');
        if (dayNightModeSelect) {
            dayNightModeSelect.value = this.parameters.dayNightMode;
            this.updateEnvironment();
        }
        
        // Update checkboxes
        const autoRotateCheck = document.getElementById('autoRotate');
        if (autoRotateCheck) {
            autoRotateCheck.checked = this.parameters.autoRotate;
            this.controls.autoRotate = this.parameters.autoRotate;
        }
        
        const showBoundingBoxCheck = document.getElementById('showBoundingBox');
        if (showBoundingBoxCheck) {
            showBoundingBoxCheck.checked = this.parameters.showBoundingBox;
            if (this.boxWireframe) {
                this.boxWireframe.visible = this.parameters.showBoundingBox;
            }
        }
        
        // Update bounding box dimensions
        this.updateBoundingBox();
    }
    
    updateEnvironment() {
        // Update scene background and lighting based on day/night mode
        switch(this.parameters.dayNightMode) {
            case 'day':
                // Sky blue background with clouds
                this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
                if (this.directionalLight) {
                    this.directionalLight.intensity = 0.8;
                    this.directionalLight.color.setHex(0xffffff);
                }
                if (this.hemisphereLight) {
                    this.hemisphereLight.intensity = 0.6;
                    this.hemisphereLight.skyColor.setHex(0x87CEEB);
                    this.hemisphereLight.groundColor.setHex(0xffffff);
                }
                break;
            case 'dawn':
                // Orange/pink dawn colors
                this.scene.background = new THREE.Color(0xFF6B47); // Dawn orange
                if (this.directionalLight) {
                    this.directionalLight.intensity = 0.6;
                    this.directionalLight.color.setHex(0xFFB347);
                }
                if (this.hemisphereLight) {
                    this.hemisphereLight.intensity = 0.4;
                    this.hemisphereLight.skyColor.setHex(0xFF6B47);
                    this.hemisphereLight.groundColor.setHex(0xFFB347);
                }
                break;
            case 'dusk':
                // Purple/orange dusk colors
                this.scene.background = new THREE.Color(0x4B0082); // Indigo
                if (this.directionalLight) {
                    this.directionalLight.intensity = 0.4;
                    this.directionalLight.color.setHex(0xFF8C00);
                }
                if (this.hemisphereLight) {
                    this.hemisphereLight.intensity = 0.3;
                    this.hemisphereLight.skyColor.setHex(0x4B0082);
                    this.hemisphereLight.groundColor.setHex(0xFF8C00);
                }
                break;
            case 'night':
            default:
                // Dark night sky
                this.scene.background = new THREE.Color(0x000011); // Very dark blue
                if (this.directionalLight) {
                    this.directionalLight.intensity = 0.3;
                    this.directionalLight.color.setHex(0x404040);
                }
                if (this.hemisphereLight) {
                    this.hemisphereLight.intensity = 0.2;
                    this.hemisphereLight.skyColor.setHex(0x000033);
                    this.hemisphereLight.groundColor.setHex(0x111111);
                }
                break;
        }
        
        // Update bird/fish colors for day mode (make them darker for contrast)
        if (this.parameters.dayNightMode === 'day') {
            this.updateCreatureColorsForDay();
        } else {
            this.updateCreatureColorsForNight();
        }
    }
    
    updateCreatureColorsForDay() {
        // Make creatures darker against the bright sky
        this.birds.forEach(bird => {
            if (bird.mesh && bird.mesh.material) {
                const material = bird.mesh.material;
                if (this.parameters.creatureType === 'bird') {
                    material.color.setHex(0x333333); // Dark gray birds
                } else {
                    // Fish can keep some color but darker
                    switch(this.parameters.colorScheme) {
                        case 'tropical':
                            material.color.setHex(0x006400); // Dark green
                            break;
                        case 'coral':
                            material.color.setHex(0x8B4513); // Saddle brown
                            break;
                        default:
                            material.color.setHex(0x1E90FF); // Dodger blue
                    }
                }
            }
        });
    }
    
    updateCreatureColorsForNight() {
        // Restore normal colors for night modes
        this.birds.forEach(bird => {
            if (bird.mesh && bird.mesh.material) {
                bird.updateColor(this.parameters);
            }
        });
    }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
    const simulation = new Murmuration3D();
    window.murmuration3D = simulation;
    
    console.log('🎯 3D Murmuration Simulation Started!');
    console.log('🎮 Controls:');
    console.log('  Mouse: Rotate/Pan/Zoom camera');
    console.log('  H: Toggle controls');
    console.log('  F: Fullscreen');
    console.log('  Space: Pause');
    console.log('  S: Toggle stats');
    console.log('  C: Toggle center attraction on/off');
    console.log('  V: Toggle center point visibility');
    console.log('  M: Switch between bird and fish shapes');
    console.log('  B: Switch camera mode (free/bird-eye view)');
    console.log('  N: Follow next bird');
    console.log('  P: Follow previous bird');
});