import { Bird } from './bird.js';
import { Vector2 } from './vector.js';

export class Flock {
    constructor(initialBirdCount = 1000) {
        this.birds = [];
        this.spatialGrid = null;
        this.gridSize = 50;
        this.bounds = { width: 1920, height: 1080 };
        this.stats = {
            avgNeighbors: 0,
            cohesion: 0,
            totalStress: 0
        };
        
        // Removed flockSpread - now uses fixed reasonable distribution
        this.flowFields = [];
        this.lastFlowFieldUpdate = 0;
        this.emergentGroups = [];
        
        this.initializeBirds(initialBirdCount);
        this.setupSpatialGrid();
    }
    
    initializeBirds(count) {
        this.birds = [];
        const centerX = this.bounds.width / 2;
        const centerY = this.bounds.height / 2;
        const radius = Math.min(this.bounds.width, this.bounds.height) * 0.3;
        
        // Create multiple starting clusters for more natural grouping
        const numClusters = 3 + Math.floor(Math.random() * 3);
        const birdsPerCluster = Math.floor(count / numClusters);
        
        for (let cluster = 0; cluster < numClusters; cluster++) {
            const clusterAngle = (cluster / numClusters) * Math.PI * 2;
            const clusterCenterX = centerX + Math.cos(clusterAngle) * radius * 0.5;
            const clusterCenterY = centerY + Math.sin(clusterAngle) * radius * 0.5;
            const clusterRadius = radius * 0.3;
            
            const birdsInThisCluster = cluster === numClusters - 1 ? 
                count - cluster * birdsPerCluster : birdsPerCluster;
            
            for (let i = 0; i < birdsInThisCluster; i++) {
                const angle = Math.random() * Math.PI * 2;
                const distance = Math.random() * clusterRadius;
                const x = clusterCenterX + Math.cos(angle) * distance;
                const y = clusterCenterY + Math.sin(angle) * distance;
                const bird = new Bird(x, y, cluster * birdsPerCluster + i);
                bird.groupId = cluster;
                this.birds.push(bird);
            }
        }
    }
    
    setupSpatialGrid() {
        const cols = Math.ceil(this.bounds.width / this.gridSize);
        const rows = Math.ceil(this.bounds.height / this.gridSize);
        
        this.spatialGrid = {
            cols: cols,
            rows: rows,
            cells: new Array(cols * rows).fill(null).map(() => [])
        };
    }
    
    clearSpatialGrid() {
        for (let cell of this.spatialGrid.cells) {
            cell.length = 0;
        }
    }
    
    addToSpatialGrid(bird) {
        const col = Math.floor(bird.position.x / this.gridSize);
        const row = Math.floor(bird.position.y / this.gridSize);
        
        if (col >= 0 && col < this.spatialGrid.cols && 
            row >= 0 && row < this.spatialGrid.rows) {
            const index = row * this.spatialGrid.cols + col;
            this.spatialGrid.cells[index].push(bird);
        }
    }
    
    getNeighborCells(bird) {
        const col = Math.floor(bird.position.x / this.gridSize);
        const row = Math.floor(bird.position.y / this.gridSize);
        const neighbors = [];
        
        for (let i = -1; i <= 1; i++) {
            for (let j = -1; j <= 1; j++) {
                const newCol = col + i;
                const newRow = row + j;
                
                if (newCol >= 0 && newCol < this.spatialGrid.cols &&
                    newRow >= 0 && newRow < this.spatialGrid.rows) {
                    const index = newRow * this.spatialGrid.cols + newCol;
                    neighbors.push(...this.spatialGrid.cells[index]);
                }
            }
        }
        
        return neighbors;
    }
    
    findNeighborsOptimized(bird, params) {
        const nearbyBirds = this.getNeighborCells(bird);
        bird.findNeighbors(nearbyBirds, params);
    }
    
    updateBirdCount(newCount) {
        const currentCount = this.birds.length;
        
        if (newCount > currentCount) {
            const margin = 100;
            for (let i = currentCount; i < newCount; i++) {
                const x = margin + Math.random() * (this.bounds.width - 2 * margin);
                const y = margin + Math.random() * (this.bounds.height - 2 * margin);
                this.birds.push(new Bird(x, y, i));
            }
        } else if (newCount < currentCount) {
            this.birds = this.birds.slice(0, newCount);
        }
    }
    
    setBounds(width, height) {
        this.bounds.width = width;
        this.bounds.height = height;
        this.setupSpatialGrid();
    }
    
    applyPreset(presetName) {
        const presets = {
            tight: {
                separation: 0.15,
                alignment: 0.3,
                cohesion: 0.008,
                noiseIntensity: 0.2
            },
            loose: {
                separation: 0.05,
                alignment: 0.1,
                cohesion: 0.001,
                noiseIntensity: 1.2
            },
            panic: {
                separation: 0.2,
                alignment: 0.5,
                cohesion: 0.001,
                noiseIntensity: 0.8
            },
            streaming: {
                separation: 0.08,
                alignment: 0.4,
                cohesion: 0.002,
                noiseIntensity: 0.3
            },
            unity: {
                separation: 0.06,
                alignment: 0.6,
                cohesion: 0.015,
                noiseIntensity: 0.1
            }
        };
        
        return presets[presetName] || null;
    }
    
    calculateStats() {
        let totalNeighbors = 0;
        let totalDistance = 0;
        let totalStress = 0;
        let validBirds = 0;
        
        for (let bird of this.birds) {
            totalNeighbors += bird.nearNeighbors.length;
            totalStress += bird.stress;
            validBirds++;
            
            if (bird.nearNeighbors.length > 0) {
                let distanceSum = 0;
                for (let neighbor of bird.nearNeighbors) {
                    distanceSum += bird.position.distanceTo(neighbor.position);
                }
                totalDistance += distanceSum / bird.nearNeighbors.length;
            }
        }
        
        this.stats.avgNeighbors = validBirds > 0 ? totalNeighbors / validBirds : 0;
        this.stats.cohesion = validBirds > 0 ? totalDistance / validBirds : 0;
        this.stats.totalStress = validBirds > 0 ? totalStress / validBirds : 0;
    }
    
    reset() {
        this.initializeBirds(this.birds.length);
        this.flowFields = [];
        this.emergentGroups = [];
    }
    
    update(params, noise, time, mousePos, camera) {
        this.clearSpatialGrid();
        
        for (let bird of this.birds) {
            this.addToSpatialGrid(bird);
        }
        
        for (let bird of this.birds) {
            this.findNeighborsOptimized(bird, params);
        }
        
        for (let bird of this.birds) {
            bird.update(params, noise, time, mousePos, this.bounds, camera, this);
            bird.updateColor(params.colorScheme, bird.stress);
        }
        
        this.updateFlowFields(time);
        this.detectEmergentGroups();
        this.calculateStats();
    }
    
    updateFlowFields(time) {
        if (time - this.lastFlowFieldUpdate > 5000) {
            this.lastFlowFieldUpdate = time;
            
            // Create occasional flow disturbances
            if (Math.random() < 0.3) {
                const flowField = {
                    center: {
                        x: Math.random() * this.bounds.width,
                        y: Math.random() * this.bounds.height
                    },
                    strength: 0.5 + Math.random() * 1.0,
                    radius: 100 + Math.random() * 200,
                    angle: Math.random() * Math.PI * 2,
                    lifetime: 10000 + Math.random() * 20000,
                    created: time
                };
                this.flowFields.push(flowField);
            }
        }
        
        // Remove expired flow fields
        this.flowFields = this.flowFields.filter(field => 
            time - field.created < field.lifetime
        );
    }
    
    detectEmergentGroups() {
        this.emergentGroups = [];
        const processed = new Set();
        
        for (let bird of this.birds) {
            if (processed.has(bird.id)) continue;
            
            const group = this.findConnectedGroup(bird, processed);
            if (group.length > 10) {
                this.emergentGroups.push({
                    birds: group,
                    center: this.calculateGroupCenter(group),
                    avgVelocity: this.calculateGroupVelocity(group),
                    cohesion: this.calculateGroupCohesion(group)
                });
            }
        }
    }
    
    findConnectedGroup(startBird, processed, group = []) {
        if (processed.has(startBird.id)) return group;
        
        processed.add(startBird.id);
        group.push(startBird);
        
        for (let neighbor of startBird.nearNeighbors) {
            if (!processed.has(neighbor.id)) {
                const distance = startBird.position.distanceTo(neighbor.position);
                if (distance < 50) {
                    this.findConnectedGroup(neighbor, processed, group);
                }
            }
        }
        
        return group;
    }
    
    calculateGroupCenter(group) {
        const center = { x: 0, y: 0 };
        for (let bird of group) {
            center.x += bird.position.x;
            center.y += bird.position.y;
        }
        center.x /= group.length;
        center.y /= group.length;
        return center;
    }
    
    calculateGroupVelocity(group) {
        const velocity = { x: 0, y: 0 };
        for (let bird of group) {
            velocity.x += bird.velocity.x;
            velocity.y += bird.velocity.y;
        }
        velocity.x /= group.length;
        velocity.y /= group.length;
        return velocity;
    }
    
    calculateGroupCohesion(group) {
        let totalDistance = 0;
        let pairCount = 0;
        
        for (let i = 0; i < group.length; i++) {
            for (let j = i + 1; j < group.length; j++) {
                totalDistance += group[i].position.distanceTo(group[j].position);
                pairCount++;
            }
        }
        
        return pairCount > 0 ? totalDistance / pairCount : 0;
    }
    
    draw(ctx) {
        for (let bird of this.birds) {
            bird.draw(ctx);
        }
    }
    
    drawDensityVisualization(ctx, params) {
        if (!params.showDensity) return;
        
        const imageData = ctx.createImageData(this.bounds.width, this.bounds.height);
        const data = imageData.data;
        
        const densityMap = new Array(Math.ceil(this.bounds.width / 10) * Math.ceil(this.bounds.height / 10)).fill(0);
        const mapWidth = Math.ceil(this.bounds.width / 10);
        
        for (let bird of this.birds) {
            const x = Math.floor(bird.position.x / 10);
            const y = Math.floor(bird.position.y / 10);
            if (x >= 0 && x < mapWidth && y >= 0 && y < Math.ceil(this.bounds.height / 10)) {
                densityMap[y * mapWidth + x]++;
            }
        }
        
        const maxDensity = Math.max(...densityMap);
        if (maxDensity === 0) return;
        
        for (let y = 0; y < this.bounds.height; y += 10) {
            for (let x = 0; x < this.bounds.width; x += 10) {
                const mapX = Math.floor(x / 10);
                const mapY = Math.floor(y / 10);
                const density = densityMap[mapY * mapWidth + mapX] / maxDensity;
                
                if (density > 0.1) {
                    const alpha = Math.floor(density * 100);
                    
                    for (let dy = 0; dy < 10 && y + dy < this.bounds.height; dy++) {
                        for (let dx = 0; dx < 10 && x + dx < this.bounds.width; dx++) {
                            const pixelIndex = ((y + dy) * this.bounds.width + (x + dx)) * 4;
                            data[pixelIndex] = 255;
                            data[pixelIndex + 1] = 100;
                            data[pixelIndex + 2] = 0;
                            data[pixelIndex + 3] = alpha;
                        }
                    }
                }
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
    }
}