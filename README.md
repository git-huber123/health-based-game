# Health Based Game

## Commit Table

| Commit                       | Hours Gained | Total Hours | Notes                                                                                                                                                                                                    |
| ---------------------------- | ------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI p5 & 6                    | 1.6h         | 28.0h       | The base system is pretty good, now I need the ai to be actually smart enough to win games                                                                                                               |
| AI p4                        | 1.0H         | 26.4H       | Refining the training - penalizing for taking damage, boosting for dealing damage, saving stats, etc. Still kinda stupid, but a lot better than the start                                                |
| AI p3                        | 1.2H         | 25.4H       | I haven't actually tested it yet, but completed all of the systems - so let's see!                                                                                                                       |
| AI p2                        | 1.6H         | 24.2H       | It doesn't work yet, but I wanted to commit now so I don't have an extra large commit, yk?                                                                                                               |
| AI p1                        | 0.4H         | 22.6H       | If the AI actually ends up working, it'll be really cool - and I won't have to rewrite that much code even! (~50 lines, my guess)                                                                        |
| Respawning                   | 0.7H         | 22.2H       | You can now respawn after death! You go and get your loot that you left, with a small level and xp penalty, and any active spawners are reset                                                            |
| Spawners P1 & P2             | 1.4H         | 21.5H       | Spawners that have 4 waves of enemies, are immortal until all 4 waves are done, close you in the arena, and have good drops. Also are on the minimap. Only 3 per map!                                    |
| "Clearing" Rooms             | 0.3H         | 20.1H       | Enemies only spawn in rooms you haven't been in, so they don't backstab you, and don't spawn in hallways                                                                                                 |
| Boss Enemy Spawning          | 0.6H         | 19.8H       | The boss can now spawn a normal enemy near it every 5 seconds - pretty cool, no? Also made some values globally accesible on the window object, so I don't have to rely on RNG for getting a boss        |
| Laser & Overcharged          | 1.5H         | 19.2H       | Added a laser that can hit enemies through walls, and an overcharged shot that does 1.5x damage. Overcharged & laser cost HP, and the laser also takes your XP, but are useful for stressful situations. |
| (Broken) Popup Text          | 0.8H         | 17.7H       | Also fixed some bugs. Anyways, for the popup text, I think I'll put it directly in the drops                                                                                                             |
| Minimap                      | 0.9H         | 16.9H       | Really cool, and I cached it on another canvas to prevent lag! yay                                                                                                                                       |
| Pathfinding (BFS)            | 1.2H         | 16.0H       | Not that big of a feature, but it took FOREVER to bugfix everything                                                                                                                                      |
| Procedurally Gen'd Rooms     | 0.6H         | 14.8H       | I'm going to add a minimap and BFS pathfinding for the enemies next                                                                                                                                      |
| Shooter Enemy                | 0.3H         | 14.2H       | The enemy shoots things at you, obv. Also made it so enemies don't spawn on the screen later in the game                                                                                                 |
| Bugs & Shockwave Fix         | 0.3H         | 13.9H       | Fixed a few bugs, and turned shockwaves into an array so multiple can exist at once                                                                                                                      |
| Multishot                    | 0.3H         | 13.6H       | Very cool but also simple feature                                                                                                                                                                        |
| Magnetism & Good Spawn Rates | 0.4H         | 13.3H       | Orbs go towards you, and spawn rates react to the # of enemies left                                                                                                                                      |
| Health Drops                 | 0.7H         | 12.9H       | They look like the XP orbs in Slither.io                                                                                                                                                                 |
| Bomber Enemy                 | 0.9H         | 12.2H       | It's a very dramatic explosion imo                                                                                                                                                                       |
| Spawing & Transition         | 0.4H         | 11.3H       | The transition screen is quite useful                                                                                                                                                                    |
| Dashing                      | 0.6H         | 10.9H       | I had to make like 3 versions so took longer                                                                                                                                                             |
| Aura & Mouse Spin            | 0.9H         | 10.3H       | The mouse spins nicely, aura looks cool & is effective                                                                                                                                                   |
| Mouse & Particles            | 0.7H         | 9.4H        | Particles are cool, but the mouse is really cool                                                                                                                                                         |
| VFX & Aura                   | 0.6H         | 8.7H        | The projectiles look insane now!                                                                                                                                                                         |
| More Buttons                 | 0.4H         | 8.1H        | The pause menu is pretty important, clickableBtns is a cool var!                                                                                                                                         |
| Swap WASD & Mouse            | 0.6H         | 7.7H        | It's better with mouse shooting & WASD movement, IMO                                                                                                                                                     |
| Upgrades                     | 0.5H         | 7.1H        | Pretty good progress, need to make the game loop balanced tho                                                                                                                                            |
| Init                         | N/A          | 6.6H        | Really need to start this from the first commit                                                                                                                                                          |

## Controls

| Key        | What it does          |
| ---------- | --------------------- |
| W/A/S/D    | Up/Left/Down/Right    |
| Left click | Fire Projectile       |
| Space      | Dash (5 sec cooldown) |
| Shift      | Overdrive mode        |
