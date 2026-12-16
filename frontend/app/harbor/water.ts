import * as T from "three";
import { painted } from "./models";

function randomSource(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}

// Bake the distant sky once. The quays, cranes, sea and vessel have real depth.
export function skyline(aspect: number) {
  const mobile = aspect > 1.55;
  const w = 1536,
    h = Math.round(w / aspect);
  return painted(w, h, (c) => {
    const rand = randomSource(19);
    const sunset = c.createLinearGradient(0, 0, 0, h * 0.46);
    for (const [i, color] of ["#226584", "#77a6b2", "#ffb581", "#fb8262", "#ffe0b0"].entries())
      sunset.addColorStop(i / 4, color);
    c.fillStyle = sunset;
    c.fillRect(0, 0, w, h);
    const x = w * (mobile ? 0.375 : 0.188),
      y = h * (mobile ? 0.185 : 0.144),
      r = Math.min(w * 0.064, h * 0.073);
    const halo = c.createRadialGradient(x, y, 0, x, y, r * 4.6);
    halo.addColorStop(0, "#fff9c7");
    halo.addColorStop(0.27, "#ffe293e6");
    halo.addColorStop(0.6, "#ffad5e77");
    halo.addColorStop(1, "#ff945700");
    c.fillStyle = halo;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fffacd";
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
    for (let i = 0; i < 26; i++) {
      const px = w * rand(),
        py = rand() * h * 0.29;
      const size = (0.015 + rand() * 0.14) * w;
      const cloud = c.createLinearGradient(0, py - size * 0.09, 0, py);
      cloud.addColorStop(0, "#ffe2cb00");
      cloud.addColorStop(0.8, "#ffdfcd52");
      cloud.addColorStop(1, "#fff5ce00");
      c.fillStyle = cloud;
      for (let j = 0; j < 7; j++) {
        c.beginPath();
        c.ellipse(
          px + size * rand(),
          py - size * 0.015,
          size * (0.2 + rand() * 0.6),
          size * (0.012 + rand() * 0.045),
          0,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ["#df9582", "#b87f77", "#8b7476"][i];
      c.beginPath();
      c.moveTo(0, h);
      for (let j = 0; j <= 240; j++) {
        const base = h * (0.3 + i * 0.031);
        c.lineTo(
          (j * w) / 240,
          base +
            h * (0.018 * Math.sin(j * 0.068 + i * 5) + 0.011 * Math.cos(j * 0.14 + i * 2) + rand() * 0.006),
        );
      }
      c.lineTo(w, h);
      c.fill();
    }
    for (let i = 0; i < 95; i++) {
      const px = rand() * w,
        py = h * (0.335 - 0.082 * rand() ** 3);
      c.fillStyle = "#84686868";
      c.fillRect(px, py, 4 + rand() * 22, h * 0.18);
    }
  });
}

export function sea(scene: T.Scene, compact: boolean) {
  const reflection = new T.WebGLRenderTarget(compact ? 224 : 416, compact ? 128 : 384, { depthBuffer: true });
  const mirror = new T.PerspectiveCamera();
  const rand = randomSource(705);
  const pixels = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < pixels.length; i++) pixels[i] = rand() * 256;
  const noise = new T.DataTexture(pixels, 128, 128);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = T.LinearFilter;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  const uniforms = {
    clock: { value: 0 },
    energy: { value: 0 },
    ripple: { value: 9 },
    calm: { value: 0 },
    side: { value: 1 },
    reflected: { value: reflection.texture },
    noiseMap: { value: noise },
    local: { value: new T.Matrix4() },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float clock, energy;
      varying vec3 world;
      varying vec4 clip;
      void main(){
        vec4 point=modelMatrix*vec4(position,1.);
        vec2 p=point.xz;
        float t=clock;
        point.y=(.038*sin(p.x*1.6+p.y*2.9-t*1.55)+.021*sin(p.x*3.6-p.y*2.5+t*1.88)
                +.014*cos(p.x*1.4+p.y*5.8+t*2.))* (1.+.35*energy);
        world=point.xyz;
        clip=projectionMatrix*viewMatrix*point;
        gl_Position=clip;
      }`,
    fragmentShader: `
      varying vec3 world;
      varying vec4 clip;
      uniform sampler2D reflected,noiseMap;
      uniform float clock,energy,ripple,calm,side;
      uniform mat4 local;
      void main(){
        vec2 screen=clip.xy/clip.w*.5+.5;
        vec2 p=world.xz;
        float t=clock;
        vec2 flow=texture2D(noiseMap,p*vec2(.007,.013)+vec2(.0013,-.003)*t).xy-.5;
        vec2 a=texture2D(noiseMap,p*vec2(.026,.108)+flow*.018+t*vec2(.002,.009)).xy-.5;
        vec2 b=texture2D(noiseMap,p*vec2(.071,.28)+flow*.048-t*vec2(.005,.018)).xy-.5;
        vec2 normal=(flow*.35+a*.72+b*.38)*(1.+.17*energy);
        vec2 q=(local*vec4(world,1.)).xz;
        float width=1.155*(1.-smoothstep(3.0,5.55,q.x))*(.86+.14*smoothstep(-5.,-4.,q.x));
        float hull=max(abs(q.y)-width,max(q.x-5.04,-4.99-q.x));
        float rings=sin(21.*hull-4.5*t+flow.x*3.);
        float splash=exp(-abs(hull-ripple*1.35)*4.)*max(0.,1.-ripple*.48);
        normal.y+=.24*rings*splash;
        vec2 uv=vec2(screen.x,1.-screen.y)+normal*vec2(.017,.045);
        vec3 reflectedColor=texture2D(reflected,uv).rgb;
        float depth=smoothstep(.0,.76,screen.y+.08*normal.x);
        vec3 water=mix(vec3(.001,.052,.088),vec3(.009,.45,.46),depth);
        water+=vec3(.01,.048,.052)*(flow.x+.5+world.y*7.+normal.y);
        float shadow=1.-smoothstep(-.1,1.2,hull+normal.x*.23);
        water*=1.-shadow*.57;
        float fresnel=.105+.39*depth+normal.x*.094;
        vec3 color=mix(water,reflectedColor,min(.79,fresnel));
        float path=exp(-pow(abs(screen.x-.5+side*.312+normal.x*.074)*7.8,2.));
        float sun=path*smoothstep(-.09,.63,screen.y);
        float glitter=smoothstep(.31,.5,normal.y+normal.x*.25+world.y);
        color+=vec3(1.,.43,.14)*sun*(.22+glitter*3.2)*(1.-shadow);
        color+=vec3(.26,.49,.46)*glitter*.31;
        color=mix(color,color*vec3(.69,.85,1.07),calm*.75);
        float foam=1.-smoothstep(.005,.15,abs(hull+.085*normal.x));
        foam+=.35*max(0.,rings)*exp(-abs(hull)*1.8)+.68*splash;
        float tail=max(0.,-q.x-4.6);
        float wake=exp(-.28*tail)*smoothstep(0.,.8,tail);
        foam+=energy*wake*(1.1-smoothstep(.15,1.2,abs(q.y)/(1.+tail*.37))+.52*max(0.,rings));
        foam+=energy*exp(-abs(hull)*2.6)*smoothstep(1.2,4.6,q.x);
        color=mix(color,vec3(.68,.97,.9),clamp(foam*(.6+1.2*b.x+.66*a.y),0.,.94));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new T.PlaneGeometry(54, 38, compact ? 58 : 96, compact ? 48 : 72);
  geometry.rotateX(-Math.PI / 2);
  const surface = new T.Mesh(geometry, material);
  surface.position.z = -4;
  scene.add(surface);
  function reflect(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, look: T.Vector3) {
    mirror.copy(camera);
    mirror.position.y *= -1;
    mirror.lookAt(look.x, -look.y, look.z);
    surface.visible = false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    surface.visible = true;
  }
  return { uniforms, reflect, reflection, noise };
}
