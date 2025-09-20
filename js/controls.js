export class ControlPanel {
    constructor(flock, onParameterChange) {
        this.flock = flock;
        this.onParameterChange = onParameterChange;
        this.isVisible = true;
        
        this.parameters = {
            birdCount: 1000,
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
            zoom: 1.0,
            groupTension: 0.5,
            centerAttraction: 0.0,
            autoMode: false,
            transitionSpeed: 1.0
        };
        
        this.setupEventListeners();
        this.updateDisplayValues();
    }
    
    setupEventListeners() {
        this.setupSliderListeners();
        this.setupButtonListeners();
        this.setupCheckboxListeners();
        this.setupSelectListeners();
    }
    
    setupSliderListeners() {
        const sliders = [
            'birdCount', 'separation', 'alignment', 'cohesion',
            'speedMultiplier', 'noiseIntensity', 'visualRange', 'zoom', 'groupTension', 'centerAttraction', 'transitionSpeed'
        ];
        
        sliders.forEach(param => {
            const slider = document.getElementById(param);
            const valueDisplay = document.getElementById(param + 'Value');
            
            if (slider && valueDisplay) {
                slider.addEventListener('input', (e) => {
                    const value = parseFloat(e.target.value);
                    this.parameters[param] = value;
                    
                    if (param === 'speedMultiplier' || param === 'zoom') {
                        valueDisplay.textContent = value.toFixed(1) + 'x';
                    } else if (param === 'birdCount' || param === 'visualRange') {
                        valueDisplay.textContent = Math.round(value);
                    } else {
                        valueDisplay.textContent = value.toFixed(3);
                    }
                    
                    this.handleParameterChange(param, value);
                });
            }
        });
    }
    
    setupButtonListeners() {
        const presetButtons = document.querySelectorAll('.preset-btn');
        presetButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const preset = e.target.dataset.preset;
                this.applyPreset(preset);
            });
        });
        
        const resetButton = document.getElementById('resetBtn');
        if (resetButton) {
            resetButton.addEventListener('click', () => {
                this.flock.reset();
            });
        }
        
        const copySettingsButton = document.getElementById('copySettingsBtn');
        if (copySettingsButton) {
            copySettingsButton.addEventListener('click', () => {
                this.copySettings();
            });
        }
    }
    
    setupCheckboxListeners() {
        const checkboxes = ['showTrails', 'predatorMode', 'autoMode'];
        
        checkboxes.forEach(param => {
            const checkbox = document.getElementById(param);
            if (checkbox) {
                checkbox.addEventListener('change', (e) => {
                    this.parameters[param] = e.target.checked;
                    this.handleParameterChange(param, e.target.checked);
                });
            }
        });
    }
    
    setupSelectListeners() {
        const colorSchemeSelect = document.getElementById('colorScheme');
        if (colorSchemeSelect) {
            colorSchemeSelect.addEventListener('change', (e) => {
                this.parameters.colorScheme = e.target.value;
                this.handleParameterChange('colorScheme', e.target.value);
            });
        }
    }
    
    handleParameterChange(param, value) {
        if (param === 'birdCount') {
            this.flock.updateBirdCount(value);
        }
        
        if (this.onParameterChange) {
            this.onParameterChange(param, value);
        }
    }
    
    applyPreset(presetName) {
        const preset = this.flock.applyPreset(presetName);
        if (!preset) return;
        
        // Preserve current speed and zoom settings
        const preservedSettings = {
            speedMultiplier: this.parameters.speedMultiplier,
            zoom: this.parameters.zoom,
            groupTension: this.parameters.groupTension,
            centerAttraction: this.parameters.centerAttraction,
            transitionSpeed: this.parameters.transitionSpeed
        };
        
        // Apply preset parameters (excluding preserved ones)
        Object.keys(preset).forEach(param => {
            if (this.parameters.hasOwnProperty(param) && !preservedSettings.hasOwnProperty(param)) {
                this.parameters[param] = preset[param];
                this.updateSliderValue(param, preset[param]);
            }
        });
        
        // Ensure preserved settings remain unchanged
        Object.keys(preservedSettings).forEach(param => {
            this.parameters[param] = preservedSettings[param];
        });
        
        if (this.onParameterChange) {
            this.onParameterChange('preset', presetName);
        }
    }
    
    updateSliderValue(param, value) {
        const slider = document.getElementById(param);
        const valueDisplay = document.getElementById(param + 'Value');
        
        if (slider) {
            slider.value = value;
        }
        
        if (valueDisplay) {
            if (param === 'speedMultiplier' || param === 'zoom') {
                valueDisplay.textContent = value.toFixed(1) + 'x';
            } else if (param === 'birdCount' || param === 'visualRange') {
                valueDisplay.textContent = Math.round(value);
            } else {
                valueDisplay.textContent = value.toFixed(3);
            }
        }
    }
    
    updateDisplayValues() {
        Object.keys(this.parameters).forEach(param => {
            this.updateSliderValue(param, this.parameters[param]);
        });
    }
    
    toggle() {
        this.isVisible = !this.isVisible;
        const panel = document.getElementById('controls');
        if (panel) {
            panel.classList.toggle('hidden', !this.isVisible);
        }
    }
    
    updateStats(stats) {
        const birdCountStat = document.getElementById('birdCountStat');
        const avgNeighbors = document.getElementById('avgNeighbors');
        const cohesionStat = document.getElementById('cohesionStat');
        
        if (birdCountStat) {
            birdCountStat.textContent = this.flock.birds.length;
        }
        
        if (avgNeighbors) {
            avgNeighbors.textContent = stats.avgNeighbors.toFixed(1);
        }
        
        if (cohesionStat) {
            cohesionStat.textContent = (stats.cohesion / 100).toFixed(2);
        }
    }
    
    updateFPS(fps) {
        const fpsDisplay = document.getElementById('fps');
        if (fpsDisplay) {
            fpsDisplay.textContent = Math.round(fps);
        }
    }
    
    getParameters() {
        return { ...this.parameters };
    }
    
    setParameter(param, value) {
        if (this.parameters.hasOwnProperty(param)) {
            this.parameters[param] = value;
            this.updateSliderValue(param, value);
            this.handleParameterChange(param, value);
        }
    }
    
    exportSettings() {
        const settings = {
            parameters: this.parameters,
            timestamp: new Date().toISOString(),
            version: '1.0'
        };
        
        const dataStr = JSON.stringify(settings, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = `murmuration-settings-${Date.now()}.json`;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    }
    
    importSettings(settingsJson) {
        try {
            const settings = JSON.parse(settingsJson);
            if (settings.parameters) {
                Object.keys(settings.parameters).forEach(param => {
                    if (this.parameters.hasOwnProperty(param)) {
                        this.setParameter(param, settings.parameters[param]);
                    }
                });
                return true;
            }
        } catch (error) {
            console.error('Failed to import settings:', error);
            return false;
        }
        return false;
    }
    
    copySettings() {
        const settings = {
            name: `Murmuration Settings ${new Date().toLocaleTimeString()}`,
            timestamp: new Date().toISOString(),
            parameters: { ...this.parameters },
            birdCount: this.flock.birds.length,
            version: '1.0'
        };
        
        const settingsJson = JSON.stringify(settings, null, 2);
        
        try {
            navigator.clipboard.writeText(settingsJson).then(() => {
                this.showCopyFeedback('Settings copied to clipboard!');
            }).catch(() => {
                // Fallback for older browsers
                this.fallbackCopyToClipboard(settingsJson);
            });
        } catch (error) {
            this.fallbackCopyToClipboard(settingsJson);
        }
    }
    
    fallbackCopyToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
            document.execCommand('copy');
            this.showCopyFeedback('Settings copied to clipboard!');
        } catch (err) {
            this.showCopyFeedback('Copy failed - check console for JSON');
            console.log('Murmuration Settings JSON:', text);
        }
        
        document.body.removeChild(textArea);
    }
    
    showCopyFeedback(message) {
        const copyButton = document.getElementById('copySettingsBtn');
        if (copyButton) {
            const originalText = copyButton.textContent;
            copyButton.textContent = 'Copied!';
            copyButton.classList.add('copied');
            
            setTimeout(() => {
                copyButton.textContent = originalText;
                copyButton.classList.remove('copied');
            }, 2000);
        }
    }
    
    addCustomControl(name, config) {
        const controlSection = document.querySelector('.control-section:last-of-type');
        if (!controlSection) return;
        
        const controlGroup = document.createElement('div');
        controlGroup.className = 'control-group';
        
        const label = document.createElement('label');
        label.setAttribute('for', name);
        label.innerHTML = `${config.label}: <span id="${name}Value">${config.defaultValue}</span>`;
        
        const input = document.createElement('input');
        input.type = config.type || 'range';
        input.id = name;
        input.min = config.min || 0;
        input.max = config.max || 1;
        input.value = config.defaultValue || 0;
        input.step = config.step || 0.01;
        
        input.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            document.getElementById(name + 'Value').textContent = value.toFixed(3);
            if (config.onChange) {
                config.onChange(value);
            }
        });
        
        controlGroup.appendChild(label);
        controlGroup.appendChild(input);
        controlSection.appendChild(controlGroup);
    }
}