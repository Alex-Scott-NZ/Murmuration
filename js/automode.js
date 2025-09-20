export class AutoModeManager {
    constructor(controls) {
        this.controls = controls;
        this.isActive = false;
        
        this.currentTarget = null;
        this.transitionStartTime = 0;
        this.transitionDuration = 8000; // 8 seconds base duration
        this.holdDuration = 3000; // 3 seconds at target before next transition
        
        this.originalParameters = {};
        this.targetParameters = {};
        this.startParameters = {};
        
        this.lastStateChange = 0;
        this.currentState = 'unity';
        
        // Define formation states with weights (higher = more likely to return to)
        this.formations = {
            unity: {
                separation: 0.06,
                alignment: 0.6,
                cohesion: 0.015,
                noiseIntensity: 0.1,
                centerAttraction: 0.15,
                zoom: 1.2,
                weight: 4 // High weight - often returns here
            },
            dualGroups: {
                separation: 0.08,
                alignment: 0.3,
                cohesion: 0.008,
                noiseIntensity: 0.4,
                centerAttraction: 0.08,
                zoom: 1.0,
                weight: 2
            },
            tripleGroups: {
                separation: 0.1,
                alignment: 0.25,
                cohesion: 0.006,
                noiseIntensity: 0.6,
                centerAttraction: 0.05,
                zoom: 0.8,
                weight: 2
            },
            loose: {
                separation: 0.05,
                alignment: 0.1,
                cohesion: 0.001,
                noiseIntensity: 1.2,
                centerAttraction: 0.02,
                zoom: 0.7,
                weight: 1
            },
            streaming: {
                separation: 0.08,
                alignment: 0.4,
                cohesion: 0.002,
                noiseIntensity: 0.3,
                centerAttraction: 0.1,
                zoom: 1.5,
                weight: 2
            },
            tight: {
                separation: 0.15,
                alignment: 0.3,
                cohesion: 0.008,
                noiseIntensity: 0.2,
                centerAttraction: 0.2,
                zoom: 1.8,
                weight: 2
            },
            exploration: {
                separation: 0.04,
                alignment: 0.08,
                cohesion: 0.0005,
                noiseIntensity: 1.5,
                centerAttraction: 0.01,
                zoom: 0.6,
                weight: 1
            }
        };
        
        this.transitionCurve = this.easeInOutCubic;
        
        // User-defined custom formations
        this.customFormations = [];
        this.useCustomFormations = false;
    }
    
    activate(currentParams) {
        this.isActive = true;
        this.originalParameters = { ...currentParams };
        this.lastStateChange = performance.now();
        this.selectNextFormation();
    }
    
    deactivate() {
        this.isActive = false;
        this.currentTarget = null;
    }
    
    selectNextFormation() {
        const now = performance.now();
        const timeSinceLastChange = now - this.lastStateChange;
        
        // Minimum time before next transition
        if (timeSinceLastChange < (this.transitionDuration + this.holdDuration)) {
            return;
        }
        
        // Weighted random selection favoring unity and central formations
        const formations = Object.keys(this.formations);
        const weights = formations.map(name => this.formations[name].weight);
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        
        let random = Math.random() * totalWeight;
        let selectedFormation = 'unity';
        
        for (let i = 0; i < formations.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                selectedFormation = formations[i];
                break;
            }
        }
        
        // Avoid repeating the same state immediately
        if (selectedFormation === this.currentState && Math.random() < 0.7) {
            selectedFormation = 'unity'; // Default to unity if same state
        }
        
        this.startTransition(selectedFormation);
    }
    
    startTransition(targetFormation) {
        this.currentState = targetFormation;
        this.currentTarget = targetFormation;
        this.transitionStartTime = performance.now();
        this.lastStateChange = this.transitionStartTime;
        
        // Capture current parameters as start point
        this.startParameters = { ...this.controls.getParameters() };
        this.targetParameters = { ...this.formations[targetFormation] };
        
        // Randomize zoom slightly
        const baseZoom = this.targetParameters.zoom;
        this.targetParameters.zoom = baseZoom + (Math.random() - 0.5) * 0.4;
        this.targetParameters.zoom = Math.max(0.5, Math.min(3.0, this.targetParameters.zoom));
    }
    
    update(currentTime) {
        if (!this.isActive) return null;
        
        // Check if we should start a new transition
        this.selectNextFormation();
        
        if (!this.currentTarget) return null;
        
        const elapsed = currentTime - this.transitionStartTime;
        const duration = this.transitionDuration / this.controls.getParameters().transitionSpeed;
        
        if (elapsed < duration) {
            // We're in transition
            const progress = this.transitionCurve(elapsed / duration);
            return this.interpolateParameters(progress);
        } else {
            // Transition complete, hold at target
            return { ...this.targetParameters };
        }
    }
    
    interpolateParameters(progress) {
        const result = {};
        
        for (let param in this.targetParameters) {
            if (this.startParameters[param] !== undefined) {
                const start = this.startParameters[param];
                const target = this.targetParameters[param];
                result[param] = start + (target - start) * progress;
            }
        }
        
        return result;
    }
    
    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }
    
    getCurrentFormation() {
        return this.currentState;
    }
    
    getProgress() {
        if (!this.currentTarget) return 0;
        
        const elapsed = performance.now() - this.transitionStartTime;
        const duration = this.transitionDuration / this.controls.getParameters().transitionSpeed;
        
        return Math.min(elapsed / duration, 1.0);
    }
    
    // Add custom user-defined formation
    addCustomFormation(settings, name = null) {
        const formationName = name || `Custom ${this.customFormations.length + 1}`;
        
        // Extract only the parameters that affect behavior
        const formation = {
            separation: settings.separation || 0.08,
            alignment: settings.alignment || 0.15,
            cohesion: settings.cohesion || 0.003,
            noiseIntensity: settings.noiseIntensity || 0.5,
            centerAttraction: settings.centerAttraction || 0.0,
            groupTension: settings.groupTension || 0.5,
            zoom: settings.zoom || 1.0,
            weight: 2 // Default weight for custom formations
        };
        
        this.customFormations.push({
            name: formationName,
            ...formation
        });
        
        return formationName;
    }
    
    // Enable custom formations mode
    enableCustomMode() {
        this.useCustomFormations = true;
        this.currentState = 'custom';
    }
    
    // Disable custom formations mode
    disableCustomMode() {
        this.useCustomFormations = false;
    }
    
    // Clear all custom formations
    clearCustomFormations() {
        this.customFormations = [];
        this.useCustomFormations = false;
    }
    
    // Get formation pool (custom or default)
    getFormationPool() {
        if (this.useCustomFormations && this.customFormations.length > 0) {
            // Create formation object from custom formations
            const customPool = {};
            this.customFormations.forEach((formation, index) => {
                customPool[`custom_${index}`] = {
                    separation: formation.separation,
                    alignment: formation.alignment,
                    cohesion: formation.cohesion,
                    noiseIntensity: formation.noiseIntensity,
                    centerAttraction: formation.centerAttraction,
                    groupTension: formation.groupTension,
                    zoom: formation.zoom,
                    weight: formation.weight
                };
            });
            return customPool;
        }
        return this.formations;
    }
    
    // Override selectNextFormation to use custom formations if available
    selectNextFormation() {
        const now = performance.now();
        const timeSinceLastChange = now - this.lastStateChange;
        
        // Minimum time before next transition
        if (timeSinceLastChange < (this.transitionDuration + this.holdDuration)) {
            return;
        }
        
        const formationPool = this.getFormationPool();
        const formations = Object.keys(formationPool);
        
        if (formations.length === 0) {
            // Fallback to default if no formations available
            this.useCustomFormations = false;
            return;
        }
        
        const weights = formations.map(name => formationPool[name].weight);
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        
        let random = Math.random() * totalWeight;
        let selectedFormation = formations[0];
        
        for (let i = 0; i < formations.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                selectedFormation = formations[i];
                break;
            }
        }
        
        // Avoid repeating the same state immediately
        if (selectedFormation === this.currentState && Math.random() < 0.7 && formations.length > 1) {
            // Pick a different formation
            const otherFormations = formations.filter(f => f !== selectedFormation);
            selectedFormation = otherFormations[Math.floor(Math.random() * otherFormations.length)];
        }
        
        this.startTransition(selectedFormation);
    }
    
    // Override startTransition to handle custom formations
    startTransition(targetFormation) {
        this.currentState = targetFormation;
        this.currentTarget = targetFormation;
        this.transitionStartTime = performance.now();
        this.lastStateChange = this.transitionStartTime;
        
        // Capture current parameters as start point
        this.startParameters = { ...this.controls.getParameters() };
        
        // Get target parameters from the appropriate pool
        const formationPool = this.getFormationPool();
        this.targetParameters = { ...formationPool[targetFormation] };
        
        // Randomize zoom slightly
        const baseZoom = this.targetParameters.zoom;
        this.targetParameters.zoom = baseZoom + (Math.random() - 0.5) * 0.4;
        this.targetParameters.zoom = Math.max(0.5, Math.min(3.0, this.targetParameters.zoom));
    }
    
    // Get info about current mode
    getStatus() {
        return {
            isActive: this.isActive,
            useCustomFormations: this.useCustomFormations,
            customFormationCount: this.customFormations.length,
            currentFormation: this.currentState,
            progress: this.getProgress()
        };
    }
    
    // Force transition to specific formation (for testing)
    forceTransition(formationName) {
        const formationPool = this.getFormationPool();
        if (formationPool[formationName]) {
            this.startTransition(formationName);
        }
    }
}