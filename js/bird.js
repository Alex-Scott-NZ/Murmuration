import { Vector2 } from './vector.js';

export class Bird {
    constructor(x, y, id) {
        this.id = id;
        this.position = new Vector2(x, y);
        this.velocity = new Vector2(
            (Math.random() - 0.5) * 4,
            (Math.random() - 0.5) * 4
        );
        this.acceleration = new Vector2(0, 0);
        
        this.personalityTraits = {
            aggressiveness: 0.3 + Math.random() * 0.7,
            curiosity: 0.2 + Math.random() * 0.8,
            sociability: 0.4 + Math.random() * 0.6,
            energy: 0.7 + Math.random() * 0.3,
            leadership: Math.random() * 0.3,
            independence: Math.random() * 0.4,
            followTendency: 0.3 + Math.random() * 0.7
        };
        
        this.stress = 0;
        this.energy = 1;
        this.confidence = 0.5 + Math.random() * 0.5;
        this.momentum = new Vector2(0, 0);
        this.leadershipStrength = 0;
        this.followingBird = null;
        this.lastDirectionChange = 0;
        this.groupId = Math.floor(Math.random() * 10);
        
        this.noiseOffset = {
            x: Math.random() * 1000,
            y: Math.random() * 1000,
            z: Math.random() * 1000
        };
        
        this.nearNeighbors = [];
        this.mediumNeighbors = [];
        this.farNeighbors = [];
        
        this.wingPhase = Math.random() * Math.PI * 2;
        this.size = 0.8 + Math.random() * 0.4;
        
        this.trail = [];
        this.maxTrailLength = 20;
        
        this.color = { r: 255, g: 255, b: 255 };
        this.targetColor = { r: 255, g: 255, b: 255 };
    }
    
    findNeighbors(birds, params) {
        this.nearNeighbors = [];
        this.mediumNeighbors = [];
        this.farNeighbors = [];
        
        const visualRangeSq = params.visualRange * params.visualRange;
        const mediumRangeSq = (params.visualRange * 2) * (params.visualRange * 2);
        const farRangeSq = (params.visualRange * 3) * (params.visualRange * 3);
        
        const neighbors = [];
        
        for (let other of birds) {
            if (other === this) continue;
            
            const distSq = this.position.distanceToSquared(other.position);
            
            if (distSq < visualRangeSq) {
                neighbors.push({ bird: other, distSq });
            } else if (distSq < mediumRangeSq) {
                this.mediumNeighbors.push(other);
            } else if (distSq < farRangeSq) {
                this.farNeighbors.push(other);
            }
        }
        
        neighbors.sort((a, b) => a.distSq - b.distSq);
        const topologicalLimit = 7;
        this.nearNeighbors = neighbors.slice(0, topologicalLimit).map(n => n.bird);
    }
    
    calculateSeparation(params) {
        const force = new Vector2(0, 0);
        // Group tension affects personal space - higher tension = willing to be closer
        const effectiveRange = params.protectedRange * (1.1 - params.groupTension * 0.3);
        const protectedRangeSq = effectiveRange * effectiveRange;
        
        for (let neighbor of this.nearNeighbors) {
            const distSq = this.position.distanceToSquared(neighbor.position);
            
            if (distSq < protectedRangeSq && distSq > 0) {
                const diff = this.position.clone().sub(neighbor.position);
                const dist = Math.sqrt(distSq);
                diff.divideScalar(dist * dist);
                force.add(diff);
                
                this.stress = Math.min(1, this.stress + 0.01);
            }
        }
        
        return force.multiplyScalar(params.separation * this.personalityTraits.aggressiveness);
    }
    
    calculateAlignment(params) {
        if (this.nearNeighbors.length === 0) return new Vector2(0, 0);
        
        const avgVelocity = new Vector2(0, 0);
        let weightSum = 0;
        
        // Weight alignment by neighbor confidence and leadership
        for (let neighbor of this.nearNeighbors) {
            const weight = 1 + neighbor.confidence + neighbor.leadershipStrength;
            avgVelocity.add(neighbor.velocity.clone().multiplyScalar(weight));
            weightSum += weight;
        }
        
        if (weightSum > 0) {
            avgVelocity.divideScalar(weightSum);
        }
        
        avgVelocity.sub(this.velocity);
        
        // Leaders align less, followers align more
        const alignmentStrength = params.alignment * 
            (this.personalityTraits.sociability + this.personalityTraits.followTendency) * 
            (1 - this.personalityTraits.independence * 0.5);
        
        return avgVelocity.multiplyScalar(alignmentStrength);
    }
    
    calculateCohesion(params) {
        if (this.nearNeighbors.length === 0) return new Vector2(0, 0);
        
        const centerOfMass = new Vector2(0, 0);
        
        for (let neighbor of this.nearNeighbors) {
            centerOfMass.add(neighbor.position);
        }
        
        centerOfMass.divideScalar(this.nearNeighbors.length);
        
        const force = centerOfMass.sub(this.position);
        
        if (this.mediumNeighbors.length > 0) {
            const mediumCenter = new Vector2(0, 0);
            for (let neighbor of this.mediumNeighbors) {
                mediumCenter.add(neighbor.position);
            }
            mediumCenter.divideScalar(this.mediumNeighbors.length);
            mediumCenter.sub(this.position);
            force.add(mediumCenter.multiplyScalar(0.3 * params.groupTension));
        }
        
        // Group tension affects how strongly birds are drawn together
        const cohesionStrength = params.cohesion * this.personalityTraits.sociability * params.groupTension;
        
        return force.multiplyScalar(cohesionStrength);
    }
    
    applyNoise(noise, params, time) {
        const noiseForce = noise.get3D(
            this.position.x * 0.005 + this.noiseOffset.x,
            this.position.y * 0.005 + this.noiseOffset.y,
            time * 0.001 + this.noiseOffset.z
        );
        
        // Leaders get stronger exploration, followers get less
        const explorationStrength = params.noiseIntensity * 
            (this.personalityTraits.curiosity + this.personalityTraits.independence) * 
            (0.8 + this.personalityTraits.leadership * 0.4);
        
        const explorationForce = new Vector2(
            noiseForce.x * explorationStrength,
            noiseForce.y * explorationStrength
        );
        
        return explorationForce;
    }
    
    avoidPredator(mousePos, params) {
        if (!mousePos || !params.predatorMode) return new Vector2(0, 0);
        
        const dist = this.position.distanceTo(mousePos);
        const dangerZone = params.visualRange * 3;
        
        if (dist < dangerZone) {
            const force = this.position.clone().sub(mousePos);
            force.normalize();
            
            const intensity = 1 - (dist / dangerZone);
            force.multiplyScalar(intensity * 5);
            
            this.stress = Math.min(1, this.stress + intensity * 0.05);
            
            return force;
        }
        
        return new Vector2(0, 0);
    }
    
    boundPosition(width, height, camera) {
        const force = new Vector2(0, 0);
        const margin = 100;
        const turnFactor = 0.3;
        
        // Gentle edge avoidance - no center preference
        if (this.position.x < margin) {
            force.x += turnFactor * (1 - this.position.x / margin);
        } else if (this.position.x > width - margin) {
            force.x -= turnFactor * (1 - (width - this.position.x) / margin);
        }
        
        if (this.position.y < margin) {
            force.y += turnFactor * (1 - this.position.y / margin);
        } else if (this.position.y > height - margin) {
            force.y -= turnFactor * (1 - (height - this.position.y) / margin);
        }
        
        return force;
    }
    
    centerAttraction(params, bounds) {
        const force = new Vector2(0, 0);
        
        if (params.centerAttraction > 0) {
            const centerX = bounds.width / 2;
            const centerY = bounds.height / 2;
            
            const toCenter = new Vector2(centerX - this.position.x, centerY - this.position.y);
            const distance = toCenter.length();
            
            // Create a gentle pull that's stronger when further from center
            const maxDistance = Math.min(bounds.width, bounds.height) * 0.4;
            const distanceRatio = Math.min(distance / maxDistance, 1.0);
            
            // Smooth falloff - stronger pull when further away
            const pullStrength = params.centerAttraction * distanceRatio * distanceRatio;
            
            if (distance > 0) {
                toCenter.normalize();
                toCenter.multiplyScalar(pullStrength);
                
                // Individual personality affects how much they're drawn to center
                toCenter.multiplyScalar(0.5 + this.personalityTraits.sociability * 0.5);
                
                force.add(toCenter);
            }
        }
        
        return force;
    }
    
    followLeader(params, time) {
        if (!this.followingBird || Math.random() < 0.005) {
            // Occasionally switch leaders or stop following
            this.followingBird = null;
            
            if (Math.random() < this.personalityTraits.followTendency) {
                // Find a confident neighbor to follow
                let bestLeader = null;
                let bestScore = 0;
                
                for (let neighbor of this.nearNeighbors) {
                    const score = neighbor.confidence + neighbor.leadershipStrength + 
                                neighbor.velocity.length() * 0.1;
                    if (score > bestScore && score > 0.6) {
                        bestLeader = neighbor;
                        bestScore = score;
                    }
                }
                
                this.followingBird = bestLeader;
            }
        }
        
        if (this.followingBird) {
            const toLeader = this.followingBird.position.clone().sub(this.position);
            const distance = toLeader.length();
            
            if (distance > params.visualRange * 2) {
                // Leader too far, stop following
                this.followingBird = null;
                return new Vector2(0, 0);
            }
            
            // Follow leader's direction more than position
            const leaderDirection = this.followingBird.velocity.clone().normalize();
            const followForce = leaderDirection.multiplyScalar(
                this.personalityTraits.followTendency * 0.3
            );
            
            return followForce;
        }
        
        return new Vector2(0, 0);
    }
    
    spontaneousDirectionChange(params, time) {
        const timeSinceLastChange = time - this.lastDirectionChange;
        
        // Higher chance for leaders and independent birds
        const changeChance = (this.personalityTraits.leadership + this.personalityTraits.independence) * 0.0001;
        
        if (timeSinceLastChange > 2000 && Math.random() < changeChance) {
            this.lastDirectionChange = time;
            this.confidence = Math.min(1, this.confidence + 0.2);
            this.leadershipStrength = Math.min(1, this.leadershipStrength + 0.3);
            
            // Random direction change
            const angle = Math.random() * Math.PI * 2;
            const strength = 0.5 + Math.random() * 1.0;
            
            return new Vector2(
                Math.cos(angle) * strength,
                Math.sin(angle) * strength
            );
        }
        
        return new Vector2(0, 0);
    }
    
    applyFlowFields(flowFields) {
        const force = new Vector2(0, 0);
        
        for (let field of flowFields) {
            const distance = this.position.distanceTo(field.center);
            
            if (distance < field.radius) {
                const influence = 1 - (distance / field.radius);
                const fieldForce = new Vector2(
                    Math.cos(field.angle),
                    Math.sin(field.angle)
                ).multiplyScalar(field.strength * influence * this.personalityTraits.curiosity);
                
                force.add(fieldForce);
            }
        }
        
        return force;
    }
    
    informationCascade(flock) {
        const force = new Vector2(0, 0);
        
        // React to sudden changes in nearby birds
        for (let neighbor of this.nearNeighbors) {
            if (neighbor.leadershipStrength > 0.7) {
                const reactionForce = neighbor.velocity.clone().normalize();
                reactionForce.multiplyScalar(
                    neighbor.leadershipStrength * 
                    this.personalityTraits.followTendency * 0.2
                );
                force.add(reactionForce);
            }
        }
        
        // Group momentum - birds tend to follow their group's general direction
        for (let group of flock.emergentGroups) {
            if (group.birds.includes(this) && group.birds.length > 20) {
                const groupDirection = new Vector2(group.avgVelocity.x, group.avgVelocity.y);
                groupDirection.normalize();
                groupDirection.multiplyScalar(0.1 * this.personalityTraits.sociability);
                force.add(groupDirection);
            }
        }
        
        return force;
    }
    
    update(params, noise, time, mousePos, bounds, camera, flock) {
        this.acceleration = new Vector2(0, 0);
        
        const separation = this.calculateSeparation(params);
        const alignment = this.calculateAlignment(params);
        const cohesion = this.calculateCohesion(params);
        const noiseForce = this.applyNoise(noise, params, time);
        const predatorAvoidance = this.avoidPredator(mousePos, params);
        const boundingForce = this.boundPosition(bounds.width, bounds.height, camera);
        const leaderFollow = this.followLeader(params, time);
        const spontaneousChange = this.spontaneousDirectionChange(params, time);
        const flowFieldForce = this.applyFlowFields(flock.flowFields);
        const cascadeForce = this.informationCascade(flock);
        const centerForce = this.centerAttraction(params, bounds);
        
        this.acceleration.add(separation);
        this.acceleration.add(alignment);
        this.acceleration.add(cohesion);
        this.acceleration.add(noiseForce);
        this.acceleration.add(predatorAvoidance);
        this.acceleration.add(boundingForce);
        this.acceleration.add(leaderFollow);
        this.acceleration.add(spontaneousChange);
        this.acceleration.add(flowFieldForce);
        this.acceleration.add(cascadeForce);
        this.acceleration.add(centerForce);
        
        // Apply momentum for smoother turns
        this.momentum.multiplyScalar(0.95);
        this.momentum.add(this.acceleration.clone().multiplyScalar(0.05));
        
        this.velocity.add(this.acceleration);
        this.velocity.add(this.momentum);
        
        const maxSpeed = params.maxSpeed * params.speedMultiplier * this.personalityTraits.energy;
        const minSpeed = params.minSpeed * params.speedMultiplier;
        const speed = this.velocity.length();
        
        // Variable speed based on neighbors' speed
        let avgNeighborSpeed = 0;
        if (this.nearNeighbors.length > 0) {
            for (let neighbor of this.nearNeighbors) {
                avgNeighborSpeed += neighbor.velocity.length();
            }
            avgNeighborSpeed /= this.nearNeighbors.length;
            
            // Adapt speed to neighbors
            const speedDiff = avgNeighborSpeed - speed;
            this.velocity.add(this.velocity.clone().normalize().multiplyScalar(speedDiff * 0.1));
        }
        
        const finalSpeed = this.velocity.length();
        if (finalSpeed > maxSpeed) {
            this.velocity.setLength(maxSpeed);
        } else if (finalSpeed < minSpeed && finalSpeed > 0) {
            this.velocity.setLength(minSpeed);
        }
        
        this.position.add(this.velocity);
        
        this.stress *= 0.98;
        this.energy = Math.min(1, this.energy + 0.001);
        
        // Confidence and leadership decay over time, can be renewed by actions
        this.confidence *= 0.999;
        this.leadershipStrength *= 0.995;
        
        // Update confidence based on neighbors following similar direction
        if (this.nearNeighbors.length > 0) {
            let alignmentCount = 0;
            const myDirection = this.velocity.clone().normalize();
            
            for (let neighbor of this.nearNeighbors) {
                const neighborDirection = neighbor.velocity.clone().normalize();
                const dot = myDirection.x * neighborDirection.x + myDirection.y * neighborDirection.y;
                if (dot > 0.7) alignmentCount++;
            }
            
            const alignmentRatio = alignmentCount / this.nearNeighbors.length;
            if (alignmentRatio > 0.6) {
                this.confidence = Math.min(1, this.confidence + 0.002);
            }
        }
        
        this.wingPhase += speed * 0.3;
        
        if (params.showTrails) {
            this.trail.push(this.position.clone());
            if (this.trail.length > this.maxTrailLength) {
                this.trail.shift();
            }
        } else {
            this.trail = [];
        }
    }
    
    updateColor(scheme, stress) {
        switch(scheme) {
            case 'sunset':
                const sunsetGradient = stress;
                this.targetColor = {
                    r: 255,
                    g: 150 - sunsetGradient * 100,
                    b: 50 + sunsetGradient * 50
                };
                break;
            case 'thermal':
                this.targetColor = {
                    r: 255 * (1 - stress),
                    g: 255 * (0.5 - Math.abs(stress - 0.5)),
                    b: 255 * stress
                };
                break;
            case 'ocean':
                this.targetColor = {
                    r: 50 + stress * 50,
                    g: 150 + stress * 50,
                    b: 200 + stress * 55
                };
                break;
            default:
                this.targetColor = { r: 255, g: 255, b: 255 };
        }
        
        this.color.r += (this.targetColor.r - this.color.r) * 0.1;
        this.color.g += (this.targetColor.g - this.color.g) * 0.1;
        this.color.b += (this.targetColor.b - this.color.b) * 0.1;
    }
    
    draw(ctx) {
        ctx.save();
        
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(Math.atan2(this.velocity.y, this.velocity.x));
        
        const wingSpread = Math.sin(this.wingPhase) * 0.3 + 0.7;
        const scale = this.size * (1 + this.stress * 0.2);
        
        ctx.fillStyle = `rgba(${Math.floor(this.color.r)}, ${Math.floor(this.color.g)}, ${Math.floor(this.color.b)}, 0.8)`;
        
        ctx.beginPath();
        ctx.moveTo(8 * scale, 0);
        ctx.lineTo(-4 * scale, -3 * scale * wingSpread);
        ctx.lineTo(-2 * scale, 0);
        ctx.lineTo(-4 * scale, 3 * scale * wingSpread);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
        
        if (this.trail.length > 1) {
            ctx.strokeStyle = `rgba(${Math.floor(this.color.r)}, ${Math.floor(this.color.g)}, ${Math.floor(this.color.b)}, 0.2)`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(this.trail[0].x, this.trail[0].y);
            for (let i = 1; i < this.trail.length; i++) {
                ctx.lineTo(this.trail[i].x, this.trail[i].y);
            }
            ctx.stroke();
        }
    }
}