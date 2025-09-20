export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.backgroundGradient = null;
        this.fogIntensity = 0.1;
        
        this.trailCanvas = document.createElement('canvas');
        this.trailCtx = this.trailCanvas.getContext('2d');
        this.trailCanvas.width = this.width;
        this.trailCanvas.height = this.height;
        
        this.setupBackgrounds();
    }
    
    setupBackgrounds() {
        this.backgroundGradients = {
            classic: () => {
                const gradient = this.ctx.createRadialGradient(
                    this.width / 2, this.height / 2, 0,
                    this.width / 2, this.height / 2, Math.max(this.width, this.height) / 2
                );
                gradient.addColorStop(0, '#000814');
                gradient.addColorStop(1, '#000000');
                return gradient;
            },
            sunset: () => {
                const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
                gradient.addColorStop(0, '#FF6B35');
                gradient.addColorStop(0.3, '#F7931E');
                gradient.addColorStop(0.7, '#FFD23F');
                gradient.addColorStop(1, '#001219');
                return gradient;
            },
            ocean: () => {
                const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
                gradient.addColorStop(0, '#023047');
                gradient.addColorStop(0.5, '#219EBC');
                gradient.addColorStop(1, '#8ECAE6');
                return gradient;
            },
            thermal: () => {
                const gradient = this.ctx.createRadialGradient(
                    this.width / 2, this.height / 2, 0,
                    this.width / 2, this.height / 2, Math.max(this.width, this.height) / 2
                );
                gradient.addColorStop(0, '#1a0033');
                gradient.addColorStop(0.5, '#330066');
                gradient.addColorStop(1, '#000000');
                return gradient;
            }
        };
    }
    
    resize(width, height) {
        this.width = width;
        this.height = height;
        this.canvas.width = width;
        this.canvas.height = height;
        
        this.trailCanvas.width = width;
        this.trailCanvas.height = height;
        
        this.setupBackgrounds();
    }
    
    clear(colorScheme = 'classic') {
        this.ctx.fillStyle = this.backgroundGradients[colorScheme]();
        this.ctx.fillRect(0, 0, this.width, this.height);
    }
    
    clearTrails() {
        this.trailCtx.clearRect(0, 0, this.width, this.height);
    }
    
    drawTrails(birds, params, camera) {
        if (!params.showTrails) {
            this.clearTrails();
            return;
        }
        
        this.trailCtx.save();
        
        // Apply camera transform to trail canvas
        this.trailCtx.translate(this.width / 2, this.height / 2);
        this.trailCtx.scale(camera.zoom, camera.zoom);
        this.trailCtx.translate(-this.width / 2, -this.height / 2);
        
        this.trailCtx.globalCompositeOperation = 'source-over';
        this.trailCtx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        this.trailCtx.fillRect(0, 0, this.width, this.height);
        
        this.trailCtx.globalCompositeOperation = 'lighter';
        
        for (let bird of birds) {
            if (bird.trail.length > 1) {
                this.trailCtx.strokeStyle = `rgba(${Math.floor(bird.color.r)}, ${Math.floor(bird.color.g)}, ${Math.floor(bird.color.b)}, 0.6)`;
                this.trailCtx.lineWidth = 2 * camera.zoom;
                this.trailCtx.lineCap = 'round';
                
                this.trailCtx.beginPath();
                this.trailCtx.moveTo(bird.trail[0].x, bird.trail[0].y);
                
                for (let i = 1; i < bird.trail.length; i++) {
                    const alpha = i / bird.trail.length;
                    this.trailCtx.globalAlpha = alpha * 0.8;
                    this.trailCtx.lineTo(bird.trail[i].x, bird.trail[i].y);
                }
                
                this.trailCtx.stroke();
                this.trailCtx.globalAlpha = 1;
            }
        }
        
        this.trailCtx.restore();
        
        this.ctx.globalCompositeOperation = 'screen';
        this.ctx.drawImage(this.trailCanvas, 0, 0);
        this.ctx.globalCompositeOperation = 'source-over';
    }
    
    drawBirds(birds, params, camera) {
        this.ctx.save();
        
        // Apply camera transform
        this.ctx.translate(this.width / 2, this.height / 2);
        this.ctx.scale(camera.zoom, camera.zoom);
        this.ctx.translate(-this.width / 2, -this.height / 2);
        
        for (let bird of birds) {
            this.drawBird(bird, params);
        }
        
        this.ctx.restore();
    }
    
    drawBird(bird, params) {
        this.ctx.save();
        
        const distanceFromCenter = Math.sqrt(
            Math.pow(bird.position.x - this.width / 2, 2) +
            Math.pow(bird.position.y - this.height / 2, 2)
        );
        const maxDistance = Math.sqrt(Math.pow(this.width / 2, 2) + Math.pow(this.height / 2, 2));
        const fogFactor = 1 - (distanceFromCenter / maxDistance) * this.fogIntensity;
        
        this.ctx.translate(bird.position.x, bird.position.y);
        this.ctx.rotate(Math.atan2(bird.velocity.y, bird.velocity.x));
        
        const wingSpread = Math.sin(bird.wingPhase) * 0.4 + 0.8;
        const scale = bird.size * (1 + bird.stress * 0.3);
        const speed = bird.velocity.length();
        const bodyStretch = Math.min(1.5, 1 + speed * 0.1);
        
        const alpha = Math.min(1, fogFactor * (0.7 + bird.energy * 0.3));
        this.ctx.fillStyle = `rgba(${Math.floor(bird.color.r)}, ${Math.floor(bird.color.g)}, ${Math.floor(bird.color.b)}, ${alpha})`;
        
        if (bird.stress > 0.5) {
            this.ctx.shadowColor = `rgba(255, 100, 100, ${bird.stress * 0.5})`;
            this.ctx.shadowBlur = 3;
        }
        
        this.ctx.beginPath();
        this.ctx.moveTo(12 * scale * bodyStretch, 0);
        this.ctx.lineTo(-6 * scale, -4 * scale * wingSpread);
        this.ctx.lineTo(-3 * scale, 0);
        this.ctx.lineTo(-6 * scale, 4 * scale * wingSpread);
        this.ctx.closePath();
        this.ctx.fill();
        
        if (speed > 3) {
            this.ctx.fillStyle = `rgba(${Math.floor(bird.color.r)}, ${Math.floor(bird.color.g)}, ${Math.floor(bird.color.b)}, ${alpha * 0.3})`;
            this.ctx.beginPath();
            this.ctx.moveTo(-8 * scale, 0);
            this.ctx.lineTo(-12 * scale, -2 * scale);
            this.ctx.lineTo(-12 * scale, 2 * scale);
            this.ctx.closePath();
            this.ctx.fill();
        }
        
        this.ctx.shadowBlur = 0;
        this.ctx.restore();
    }
    
    drawVelocityField(birds, params) {
        if (!params.showVelocityField) return;
        
        const gridSize = 40;
        const cols = Math.floor(this.width / gridSize);
        const rows = Math.floor(this.height / gridSize);
        
        this.ctx.strokeStyle = 'rgba(100, 100, 255, 0.3)';
        this.ctx.lineWidth = 1;
        
        for (let x = 0; x < cols; x++) {
            for (let y = 0; y < rows; y++) {
                const centerX = x * gridSize + gridSize / 2;
                const centerY = y * gridSize + gridSize / 2;
                
                let avgVelX = 0;
                let avgVelY = 0;
                let count = 0;
                
                for (let bird of birds) {
                    const dist = Math.sqrt(
                        Math.pow(bird.position.x - centerX, 2) +
                        Math.pow(bird.position.y - centerY, 2)
                    );
                    
                    if (dist < gridSize) {
                        avgVelX += bird.velocity.x;
                        avgVelY += bird.velocity.y;
                        count++;
                    }
                }
                
                if (count > 0) {
                    avgVelX /= count;
                    avgVelY /= count;
                    
                    const length = Math.sqrt(avgVelX * avgVelX + avgVelY * avgVelY);
                    if (length > 0.5) {
                        const scale = Math.min(20, length * 5);
                        const endX = centerX + (avgVelX / length) * scale;
                        const endY = centerY + (avgVelY / length) * scale;
                        
                        this.ctx.beginPath();
                        this.ctx.moveTo(centerX, centerY);
                        this.ctx.lineTo(endX, endY);
                        this.ctx.stroke();
                        
                        this.ctx.beginPath();
                        this.ctx.arc(endX, endY, 2, 0, Math.PI * 2);
                        this.ctx.fill();
                    }
                }
            }
        }
    }
    
    drawDensityHeatmap(flock, params) {
        if (!params.showDensity) return;
        
        const imageData = this.ctx.createImageData(this.width, this.height);
        const data = imageData.data;
        
        const gridSize = 20;
        const cols = Math.ceil(this.width / gridSize);
        const rows = Math.ceil(this.height / gridSize);
        const densityMap = new Array(cols * rows).fill(0);
        
        for (let bird of flock.birds) {
            const col = Math.floor(bird.position.x / gridSize);
            const row = Math.floor(bird.position.y / gridSize);
            
            if (col >= 0 && col < cols && row >= 0 && row < rows) {
                densityMap[row * cols + col]++;
            }
        }
        
        const maxDensity = Math.max(...densityMap);
        if (maxDensity === 0) return;
        
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const col = Math.floor(x / gridSize);
                const row = Math.floor(y / gridSize);
                const density = densityMap[row * cols + col] / maxDensity;
                
                if (density > 0.1) {
                    const pixelIndex = (y * this.width + x) * 4;
                    const intensity = Math.floor(density * 255);
                    
                    data[pixelIndex] = intensity;
                    data[pixelIndex + 1] = 0;
                    data[pixelIndex + 2] = 255 - intensity;
                    data[pixelIndex + 3] = Math.floor(density * 100);
                }
            }
        }
        
        this.ctx.putImageData(imageData, 0, 0);
    }
    
    drawPredatorInfluence(mousePos, params, camera) {
        if (!params.predatorMode || !mousePos) return;
        
        this.ctx.save();
        
        // Apply camera transform
        this.ctx.translate(this.width / 2, this.height / 2);
        this.ctx.scale(camera.zoom, camera.zoom);
        this.ctx.translate(-this.width / 2, -this.height / 2);
        
        const dangerRadius = params.visualRange * 3;
        
        const gradient = this.ctx.createRadialGradient(
            mousePos.x, mousePos.y, 0,
            mousePos.x, mousePos.y, dangerRadius
        );
        gradient.addColorStop(0, 'rgba(255, 0, 0, 0.3)');
        gradient.addColorStop(0.7, 'rgba(255, 100, 0, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 200, 0, 0)');
        
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(mousePos.x, mousePos.y, dangerRadius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(mousePos.x, mousePos.y, 10, 0, Math.PI * 2);
        this.ctx.stroke();
        
        this.ctx.restore();
    }
    
    applyPostProcessing(params) {
        if (params.motionBlur && params.motionBlur > 0) {
            this.ctx.globalCompositeOperation = 'source-over';
            this.ctx.fillStyle = `rgba(0, 0, 0, ${1 - params.motionBlur})`;
            this.ctx.fillRect(0, 0, this.width, this.height);
        }
        
        if (params.bloom && params.bloom > 0) {
            this.ctx.shadowColor = 'white';
            this.ctx.shadowBlur = params.bloom * 10;
            this.ctx.globalCompositeOperation = 'screen';
            this.ctx.drawImage(this.canvas, 0, 0);
            this.ctx.shadowBlur = 0;
            this.ctx.globalCompositeOperation = 'source-over';
        }
    }
}