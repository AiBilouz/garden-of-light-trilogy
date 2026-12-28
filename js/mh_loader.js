/* =========================================================================
   mh_loader.js v21.0 — Zero-Dependency Three.js r147 Skinned GLB 2.0 Loader
   & Skeletal Bone Animator for Blender 4.5.17 + MakeHuman (MPFB 2.0) Avatars
   Supports embedded CC0 JPEG/PNG textures, real Skeleton/SkinnedMesh,
   28-bone GPU skinning, live Moroccan outfit tinting & optional garments!
   ========================================================================= */

window.MHLoader = (function () {
  const ARCHETYPES = ['boy', 'girl', 'man', 'elder', 'woman'];
  const cache = Object.create(null);
  const loading = Object.create(null);
  const sharedGeoSet = new Set();
  const sharedTexSet = new Set();
  const sharedMatSet = new Set();
  const readyCallbacks = [];
  let preloadStarted = false;

  // Reusable scratch math objects for 60 FPS zero-GC bone animation!
  let _qChar = null;
  let _qTmp = null;
  let _euler = null;

  function ensureScratch() {
    if (!_qChar && typeof THREE !== 'undefined') {
      _qChar = new THREE.Quaternion();
      _qTmp = new THREE.Quaternion();
      _euler = new THREE.Euler(0, 0, 0, 'YXZ');
    }
  }

  function decodeTextureFromSlice(bytes, mimeType, isSRGB) {
    if (typeof THREE === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof Image === 'undefined') {
      return null;
    }
    const blob = new Blob([bytes], { type: mimeType || 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    const tex = new THREE.Texture(img);
    tex.flipY = false; // glTF 2.0 UV origin is top-left!
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    img.onload = () => {
      tex.needsUpdate = true;
      try { URL.revokeObjectURL(url); } catch {}
    };
    img.onerror = () => {
      try { URL.revokeObjectURL(url); } catch {}
    };
    img.src = url;
    sharedTexSet.add(tex);
    return tex;
  }

  function parseGLB(arrayBuffer, key) {
    if (typeof THREE === 'undefined' || !arrayBuffer || arrayBuffer.byteLength < 28) return null;
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    if (dv.getUint32(0, true) !== 0x46546c67) return null; // 'glTF'
    const jsonLen = dv.getUint32(12, true);
    let jsonStr = '';
    if (typeof TextDecoder !== 'undefined') {
      jsonStr = new TextDecoder('utf-8').decode(bytes.subarray(20, 20 + jsonLen));
    } else {
      for (let i = 0; i < jsonLen; i++) jsonStr += String.fromCharCode(bytes[20 + i]);
    }
    const gltf = JSON.parse(jsonStr);
    const binStart = 20 + jsonLen + 8;

    function readAccessor(accIdx) {
      const acc = gltf.accessors[accIdx];
      const bv = gltf.bufferViews[acc.bufferView];
      const off = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const compCount = acc.type === 'MAT4' ? 16 : acc.type === 'VEC4' ? 4 : acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : 1;
      const total = acc.count * compCount;
      const stride = bv.byteStride || 0;
      const ct = acc.componentType;
      const bpe = (ct === 5126 || ct === 5125) ? 4 : (ct === 5123 || ct === 5122) ? 2 : 1;
      const Arr = ct === 5126 ? Float32Array
        : ct === 5125 ? Uint32Array
        : ct === 5123 ? Uint16Array
        : ct === 5122 ? Int16Array
        : ct === 5120 ? Int8Array
        : Uint8Array;
      const out = new Arr(total);
      const readVal = (p) => ct === 5126 ? dv.getFloat32(p, true)
        : ct === 5125 ? dv.getUint32(p, true)
        : ct === 5123 ? dv.getUint16(p, true)
        : ct === 5122 ? dv.getInt16(p, true)
        : ct === 5120 ? dv.getInt8(p)
        : dv.getUint8(p);

      if (!stride || stride === compCount * bpe) {
        for (let i = 0; i < total; i++) out[i] = readVal(off + i * bpe);
      } else {
        for (let v = 0; v < acc.count; v++) {
          for (let c = 0; c < compCount; c++) {
            out[v * compCount + c] = readVal(off + v * stride + c * bpe);
          }
        }
      }
      return { data: out, acc, compCount };
    }

    // 1. Decode embedded CC0 JPEG/PNG textures
    const imageTexs = (gltf.images || []).map(im => {
      if (im.bufferView == null) return null;
      const bv = gltf.bufferViews[im.bufferView];
      const start = binStart + (bv.byteOffset || 0);
      const slice = bytes.slice(start, start + bv.byteLength);
      return decodeTextureFromSlice(slice, im.mimeType || 'image/jpeg', true);
    });
    const textures = (gltf.textures || []).map(t => (t.source != null ? imageTexs[t.source] : null));

    // 2. Material descriptors
    const materials = (gltf.materials || []).map(m => {
      const pbr = m.pbrMetallicRoughness || {};
      const texIdx = pbr.baseColorTexture ? pbr.baseColorTexture.index : -1;
      const normIdx = m.normalTexture ? m.normalTexture.index : -1;
      return {
        name: m.name || '',
        baseColorFactor: pbr.baseColorFactor || [1, 1, 1, 1],
        roughness: typeof pbr.roughnessFactor === 'number' ? pbr.roughnessFactor : 0.65,
        metalness: typeof pbr.metallicFactor === 'number' ? pbr.metallicFactor : 0.03,
        alphaMode: m.alphaMode || 'OPAQUE',
        alphaCutoff: typeof m.alphaCutoff === 'number' ? m.alphaCutoff : 0.35,
        doubleSided: !!m.doubleSided,
        map: texIdx >= 0 ? textures[texIdx] : null,
        normalMap: normIdx >= 0 ? textures[normIdx] : null
      };
    });

    // 3. Build shared BufferGeometries & compute exact standing bounds
    let minY = Infinity, maxY = -Infinity;
    const meshes = (gltf.meshes || []).map(m => {
      const prims = [];
      for (let pi = 0; pi < (m.primitives || []).length; pi++) {
        const pr = m.primitives[pi];
        if (pr.attributes.POSITION == null) continue;
        const geo = new THREE.BufferGeometry();
        const posR = readAccessor(pr.attributes.POSITION);
        geo.setAttribute('position', new THREE.BufferAttribute(posR.data, 3));

        const mLow = (m.name || '').toLowerCase();
        if (mLow === 'body' || mLow.includes('shoe') || mLow.includes('hair') || mLow.includes('short') || mLow.includes('hijab')) {
          for (let i = 1; i < posR.data.length; i += 3) {
            const y = posR.data[i];
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }

        if (pr.indices != null) {
          const idxR = readAccessor(pr.indices);
          geo.setIndex(new THREE.BufferAttribute(idxR.data, 1));
        }
        if (pr.attributes.NORMAL != null) {
          const normR = readAccessor(pr.attributes.NORMAL);
          geo.setAttribute('normal', new THREE.BufferAttribute(normR.data, 3));
        } else {
          geo.computeVertexNormals();
        }
        if (pr.attributes.TEXCOORD_0 != null) {
          const uvR = readAccessor(pr.attributes.TEXCOORD_0);
          geo.setAttribute('uv', new THREE.BufferAttribute(uvR.data, 2));
        }
        if (pr.attributes.JOINTS_0 != null) {
          const jR = readAccessor(pr.attributes.JOINTS_0);
          const jArr = (jR.data instanceof Uint16Array) ? jR.data : new Uint16Array(jR.data);
          geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(jArr, 4));
        }
        if (pr.attributes.WEIGHTS_0 != null) {
          const wR = readAccessor(pr.attributes.WEIGHTS_0);
          let wArr;
          if (wR.data instanceof Float32Array) {
            wArr = wR.data;
          } else {
            const denom = wR.acc.componentType === 5123 ? 65535.0 : 255.0;
            wArr = new Float32Array(wR.data.length);
            for (let i = 0; i < wR.data.length; i++) wArr[i] = wR.data[i] / denom;
          }
          geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wArr, 4));
        }
        sharedGeoSet.add(geo);
        prims.push({ geo, matIdx: pr.material != null ? pr.material : 0 });
      }
      return { name: m.name || '', prims };
    });

    if (!isFinite(minY) || !isFinite(maxY)) { minY = 0; maxY = 1.6; }

    // 4. Parse Skin Inverse Bind Matrices
    const skinDef = (gltf.skins && gltf.skins[0]) || null;
    const inverseBindMatrices = [];
    if (skinDef && skinDef.inverseBindMatrices != null) {
      const ibmR = readAccessor(skinDef.inverseBindMatrices);
      for (let j = 0; j < skinDef.joints.length; j++) {
        const m4 = new THREE.Matrix4();
        m4.fromArray(ibmR.data, j * 16);
        inverseBindMatrices.push(m4);
      }
    }

    // Build shared static materials (skin, eyes, hair, eyebrows, eyelashes, shoes) once per archetype!
    const sharedMats = Object.create(null);
    materials.forEach((md, idx) => {
      const n = (md.name || '').toLowerCase();
      if (n.startsWith('g_')) return; // garment materials are tinted per outfit/NPC!
      const isAlpha = md.alphaMode === 'BLEND' || md.alphaMode === 'MASK' ||
        n.includes('eyebrow') || n.includes('eyelash') || n.includes('short') || n.includes('hair');
      const isEye = n.includes('low-poly') || n.includes('high-poly') || (n.includes('eye') && !n.includes('eyebrow') && !n.includes('eyelash'));
      const isSkin = n.includes('body');
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: md.map || null,
        emissive: isSkin ? new THREE.Color(0x2a1408) : new THREE.Color(0x000000),
        emissiveIntensity: isSkin ? 0.16 : 0,
        roughness: isEye ? 0.12 : (isSkin ? 0.54 : (isAlpha ? 0.78 : 0.48)),
        metalness: isEye ? 0.08 : 0.02,
        envMapIntensity: isEye ? 1.45 : (isSkin ? 0.85 : 0.78),
        alphaTest: isAlpha ? 0.34 : 0,
        transparent: false,
        side: isAlpha ? THREE.DoubleSide : THREE.FrontSide
      });
      sharedMatSet.add(mat);
      sharedMats[idx] = mat;
    });

    return {
      key,
      gltf,
      meshes,
      materials,
      sharedMats,
      skinDef,
      inverseBindMatrices,
      minY,
      maxY,
      height: Math.max(0.5, maxY - minY)
    };
  }

  function loadArchetype(key) {
    if (cache[key]) return Promise.resolve(cache[key]);
    if (loading[key]) return loading[key];
    if (typeof fetch !== 'function') return Promise.resolve(null);

    loading[key] = fetch('assets/models/' + key + '.glb?v=21.1')
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then(buf => {
        const parsed = parseGLB(buf, key);
        if (parsed) {
          cache[key] = parsed;
          for (let i = 0; i < readyCallbacks.length; i++) {
            try { readyCallbacks[i](key); } catch {}
          }
        }
        return parsed;
      })
      .catch(err => {
        console.warn('MHLoader failed for ' + key + ':', err && err.message ? err.message : err);
        return null;
      });
    return loading[key];
  }

  function preloadAll(onReady) {
    if (typeof onReady === 'function') readyCallbacks.push(onReady);
    if (preloadStarted) return;
    preloadStarted = true;
    ARCHETYPES.forEach(k => loadArchetype(k));
  }

  function pickArchetype(opts) {
    if (opts.mhArchetype && ARCHETYPES.includes(opts.mhArchetype)) return opts.mhArchetype;
    const isFemale = opts.gender === 'girl' || opts.headwear === 'hijab' || !!opts.lashes;
    if (opts.isHero) return isFemale ? 'girl' : 'boy';
    if (isFemale) return 'woman';
    const isElder = !!opts.elderLines ||
      opts.hairColor === 0xd1d5db || opts.hairColor === 0xe2e8f0 || opts.hairColor === 0x9ca3af ||
      opts.beardColor === 0xd1d5db || opts.beardColor === 0xe2e8f0;
    if (isElder) return 'elder';
    if ((opts.scale || 1) < 0.92 && opts.headwear === 'fez') return 'boy';
    return 'man';
  }

  function shouldShowMesh(nodeName, key, opts) {
    const n = (nodeName || '').toLowerCase();
    // Hair: always show on boy (tucked neatly under Fez); on man hide under wrapped turban/kufi so strands never poke out!
    if (n.includes('short') || n.includes('hair')) {
      if (key === 'boy') return true;
      return opts.headwear !== 'turban' && opts.headwear !== 'kufi';
    }
    if (!n.startsWith('opt_')) return true;
    if (n === 'opt_tunic' || n === 'opt_tunic_skirt' || n === 'opt_robe' || n === 'opt_robe_skirt' || n === 'opt_pants') return true;
    if (n === 'opt_hijab') return opts.headwear === 'hijab' || key === 'girl' || key === 'woman';
    if (n === 'opt_tarbouch' || n === 'opt_tarbouch_tassel') return opts.headwear === 'fez';
    if (n === 'opt_turban') return opts.headwear === 'turban';
    if (n === 'opt_kufi') return opts.headwear === 'kufi';
    if (n === 'opt_glasses') return !!opts.glasses;
    if (n === 'opt_beard') return opts.beardColor !== undefined && !opts.mustacheOnly && !opts.longBeard;
    if (n === 'opt_beard_long') return opts.beardColor !== undefined && !!opts.longBeard;
    if (n === 'opt_mustache') return opts.beardColor !== undefined && !!opts.mustacheOnly;
    return false;
  }

  function makeGarmentMat(matName, key, opts, helpers) {
    const n = (matName || '').toLowerCase();
    const robeCol = opts.robeColor ? new THREE.Color(opts.robeColor) : new THREE.Color(0x0f8a66);
    const headCol = opts.headColor ? new THREE.Color(opts.headColor) : new THREE.Color(0xf6ead0);
    const trimCol = opts.trimColor ? new THREE.Color(opts.trimColor) : new THREE.Color(0xffd56b);
    const fabricNorm = helpers && helpers.fabricNormalTex ? helpers.fabricNormalTex : null;

    if (n === 'g_glasses') {
      return new THREE.MeshStandardMaterial({ color: trimCol, metalness: 0.85, roughness: 0.22, envMapIntensity: 1.4 });
    }
    if (n === 'g_black') {
      return new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.82, metalness: 0.05 });
    }
    if (n === 'g_fez') {
      return new THREE.MeshStandardMaterial({
        color: 0xb81d30, roughness: 0.62, metalness: 0.04,
        normalMap: fabricNorm, normalScale: new THREE.Vector2(0.28, 0.28)
      });
    }
    if (n === 'g_beard') {
      const bCol = opts.beardColor !== undefined ? new THREE.Color(opts.beardColor) : (key === 'elder' ? new THREE.Color(0xd8dde6) : new THREE.Color(0x23160f));
      return new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.90, metalness: 0.02 });
    }
    if (n === 'g_scarf') {
      const sMap = helpers && helpers.getScarfTex ? helpers.getScarfTex(headCol, trimCol) : null;
      return new THREE.MeshStandardMaterial({
        color: sMap ? 0xffffff : headCol,
        map: sMap || null,
        roughness: 0.52, metalness: 0.06,
        normalMap: fabricNorm, normalScale: new THREE.Vector2(0.32, 0.32),
        envMapIntensity: 0.95,
        side: THREE.DoubleSide
      });
    }
    if (n === 'g_turban' || n === 'g_cap') {
      const tMap = helpers && helpers.getScarfTex ? helpers.getScarfTex(headCol, trimCol) : null;
      return new THREE.MeshStandardMaterial({
        color: tMap ? 0xffffff : headCol,
        map: tMap || null,
        roughness: 0.60, metalness: 0.04,
        normalMap: fabricNorm, normalScale: new THREE.Vector2(0.38, 0.38),
        side: THREE.DoubleSide
      });
    }
    if (n === 'g_pants') {
      const pCol = robeCol.clone().multiplyScalar(0.54);
      return new THREE.MeshStandardMaterial({
        color: pCol, roughness: 0.78, metalness: 0.03,
        normalMap: fabricNorm, normalScale: new THREE.Vector2(0.35, 0.35)
      });
    }
    // Default Moroccan Tunic / Djellaba Robe (g_robe)
    const clothMap = helpers && helpers.getRobeTex ? helpers.getRobeTex(robeCol, trimCol) : null;
    return new THREE.MeshStandardMaterial({
      color: clothMap ? 0xffffff : robeCol,
      map: clothMap || null,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.70,
      metalness: 0.04,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide
    });
  }

  function buildCharacter(opts, helpers) {
    ensureScratch();
    const key = pickArchetype(opts);
    const tpl = cache[key];
    if (!tpl) return null;

    const g = new THREE.Group();
    if (helpers && helpers.makeContactShadow) {
      g.add(helpers.makeContactShadow(0.34, 0.34));
    }

    const rigRoot = new THREE.Group();
    const gltf = tpl.gltf;
    const skinDef = tpl.skinDef;
    const jointSet = new Set(skinDef ? skinDef.joints : []);

    // Identify every node that is a joint or ancestor of a joint so the skeleton hierarchy is exact
    const parentOf = new Map();
    (gltf.nodes || []).forEach((n, idx) => {
      (n.children || []).forEach(c => parentOf.set(c, idx));
    });
    const boneNodeIndices = new Set(jointSet);
    jointSet.forEach(jIdx => {
      let cur = parentOf.get(jIdx);
      while (cur != null && cur !== (gltf.scenes[0]?.nodes?.[0])) {
        boneNodeIndices.add(cur);
        cur = parentOf.get(cur);
      }
    });

    const nodeObjs = new Array((gltf.nodes || []).length);
    const boneByName = Object.create(null);

    function createNode(idx) {
      if (nodeObjs[idx]) return nodeObjs[idx];
      const nd = gltf.nodes[idx];
      const isBone = boneNodeIndices.has(idx);
      const obj = isBone ? new THREE.Bone() : new THREE.Group();
      obj.name = nd.name || ('node_' + idx);
      if (nd.translation) obj.position.fromArray(nd.translation);
      if (nd.rotation) obj.quaternion.fromArray(nd.rotation);
      if (nd.scale) obj.scale.fromArray(nd.scale);
      nodeObjs[idx] = obj;
      if (isBone && nd.name) boneByName[nd.name] = obj;
      (nd.children || []).forEach(cIdx => {
        const cNd = gltf.nodes[cIdx];
        if (cNd && cNd.mesh != null) return; // attach SkinnedMeshes right onto rigRoot below!
        obj.add(createNode(cIdx));
      });
      return obj;
    }

    const rootNodes = (gltf.scenes && gltf.scenes[0] && gltf.scenes[0].nodes) || [0];
    rootNodes.forEach(rIdx => rigRoot.add(createNode(rIdx)));

    // Build Skeleton & bind all visible SkinnedMeshes
    const bones = skinDef ? skinDef.joints.map(jIdx => nodeObjs[jIdx]) : [];
    const skeleton = skinDef ? new THREE.Skeleton(bones, tpl.inverseBindMatrices) : null;

    // Save exact bind-pose character-space parent orientations for gimbal-free animation!
    rigRoot.updateMatrixWorld(true);
    const invRootQ = new THREE.Quaternion();
    rigRoot.getWorldQuaternion(invRootQ).invert();
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      if (!b) continue;
      const pWQ = new THREE.Quaternion();
      if (b.parent) b.parent.getWorldQuaternion(pWQ);
      pWQ.premultiply(invRootQ);
      b.userData.restQ = b.quaternion.clone();
      b.userData.restPos = b.position.clone();
      b.userData.pWQ = pWQ;
      b.userData.pWQInv = pWQ.clone().invert();
    }

    // Instantiate visible SkinnedMeshes sharing GPU geometries & CC0 textures
    (gltf.nodes || []).forEach(nd => {
      if (nd.mesh == null) return;
      if (!shouldShowMesh(nd.name, key, opts)) return;
      const mDef = tpl.meshes[nd.mesh];
      if (!mDef) return;
      for (let pi = 0; pi < mDef.prims.length; pi++) {
        const pr = mDef.prims[pi];
        const md = tpl.materials[pr.matIdx] || {};
        const mat = tpl.sharedMats[pr.matIdx] || makeGarmentMat(md.name, key, opts, helpers);
        const mesh = skeleton
          ? new THREE.SkinnedMesh(pr.geo, mat)
          : new THREE.Mesh(pr.geo, mat);
        mesh.name = nd.name || mDef.name;
        mesh.castShadow = false; // Lightweight inner shadow proxy handles crisp shadows at 1/500th GPU cost!
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        if (skeleton) mesh.bind(skeleton);
        rigRoot.add(mesh);
      }
    });

    // Normalize real-world height cleanly to game diorama scale (heroes ~1.18, adults ~1.30) & ground shoes on y=0!
    const targetH = ((key === 'boy' || key === 'girl') ? 1.18 : 1.30) * (opts.scale || 1.0);
    const uniformScale = targetH / tpl.height;
    rigRoot.scale.setScalar(uniformScale);
    rigRoot.position.y = -tpl.minY * uniformScale;

    // Fast 24-tri invisible inner shadow proxy (colorWrite:false, depthWrite:false — casts real sun shadow without ever appearing!)
    if (opts.castShadow !== false && helpers && helpers.shadowProxyGeo && helpers.shadowProxyMat) {
      const proxy = new THREE.Mesh(helpers.shadowProxyGeo, helpers.shadowProxyMat);
      proxy.position.set(0, targetH * 0.48, 0);
      proxy.scale.set(1.0, targetH / 1.18, 1.0);
      proxy.castShadow = true;
      g.add(proxy);
    }

    // Attach 3D Royal Moroccan Gold Waist Sash (Mdamma) & Collar Brooch onto Skeleton Bones!
    const trimCol = opts.trimColor ? new THREE.Color(opts.trimColor) : new THREE.Color(0xffd56b);
    const beltBone = boneByName['spine04'] || boneByName['spine05'];
    if (beltBone) {
      const beltHolder = new THREE.Group();
      const bWQ = new THREE.Quaternion();
      beltBone.getWorldQuaternion(bWQ);
      beltHolder.quaternion.copy(bWQ).invert();
      const isKid = (key === 'boy' || key === 'girl');
      const rX = isKid ? 0.132 : 0.192;
      const rZ = isKid ? 0.104 : 0.148;
      const beltMat = new THREE.MeshStandardMaterial({
        color: trimCol, metalness: 0.72, roughness: 0.26, envMapIntensity: 1.35
      });
      const sashRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.095, 7, 22), beltMat);
      sashRing.rotation.x = Math.PI / 2;
      sashRing.scale.set(rX, rZ, isKid ? 0.20 : 0.26);
      sashRing.position.set(0, isKid ? 0.015 : 0.02, 0.008);
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(isKid ? 0.024 : 0.032), beltMat);
      clasp.scale.set(1.2, 0.9, 0.55);
      clasp.position.set(0, isKid ? 0.015 : 0.02, rZ + 0.015);
      beltHolder.add(sashRing, clasp);
      beltBone.add(beltHolder);
    }
    const neckBone = boneByName['neck01'];
    if (neckBone && opts.headwear !== 'hijab' && key !== 'girl' && key !== 'woman') {
      const colHolder = new THREE.Group();
      const nWQ = new THREE.Quaternion();
      neckBone.getWorldQuaternion(nWQ);
      colHolder.quaternion.copy(nWQ).invert();
      const isKid = (key === 'boy');
      const colMat = new THREE.MeshStandardMaterial({
        color: trimCol, metalness: 0.68, roughness: 0.30, envMapIntensity: 1.25
      });
      const colRing = new THREE.Mesh(new THREE.TorusGeometry(isKid ? 0.068 : 0.096, isKid ? 0.012 : 0.015, 7, 18), colMat);
      colRing.rotation.x = Math.PI / 2 + 0.18;
      colRing.position.set(0, isKid ? -0.012 : -0.018, 0.008);
      colHolder.add(colRing);
      neckBone.add(colHolder);
    }

    // Attach Held Golden Moroccan Lantern or NPC Props directly to the live right wrist bone!
    let lanternG = null;
    const wristR = boneByName['wrist.R'] || boneByName['lowerarm01.R'];
    if (wristR && helpers && helpers.buildPropForHand) {
      const propObj = helpers.buildPropForHand(opts, uniformScale);
      if (propObj) {
        // Align prop cleanly into character space on the hand bone
        const handHold = new THREE.Group();
        const bWQ = new THREE.Quaternion();
        wristR.getWorldQuaternion(bWQ);
        handHold.quaternion.copy(bWQ).invert();
        handHold.position.set(0, 0.065, 0); // palm center along bone +Y
        handHold.add(propObj);
        wristR.add(handHold);
        if (opts.holdLantern) lanternG = propObj;
      }
    }

    g.add(rigRoot);
    g.userData = {
      isHuman: true,
      isMakeHuman: true,
      mhKey: key,
      holdLantern: !!opts.holdLantern,
      bones: boneByName,
      rigRoot,
      baseRigY: rigRoot.position.y,
      lanternG,
      smoothWave: 0
    };
    return g;
  }

  // Apply intuitive character-space Euler rotation (rx=pitch, ry=yaw, rz=roll) onto a MakeHuman bone!
  function poseBone(bone, rx, ry, rz) {
    if (!bone || !bone.userData.restQ) return;
    _euler.set(rx, ry, rz, 'YXZ');
    _qChar.setFromEuler(_euler);
    // localQ = pWQInv * qChar * pWQ * restQ
    _qTmp.copy(bone.userData.pWQInv).multiply(_qChar).multiply(bone.userData.pWQ).multiply(bone.userData.restQ);
    bone.quaternion.copy(_qTmp);
  }

  function animateCharacter(human, time, walkIntensity, opts = {}) {
    const hd = human && human.userData;
    if (!hd || !hd.isMakeHuman || !hd.bones) return;
    ensureScratch();
    const B = hd.bones;
    const seed = opts.seed || 0;
    const speed = opts.freq || 12;
    const ph = time * speed + seed;
    const s = Math.sin(ph) * walkIntensity;
    const c = Math.cos(ph) * walkIntensity;

    // 1. Natural Bipedal Leg Stride + Knee Flexion + Subtle Ankle Roll
    // Character space: +X = Left, +Y = Up, +Z = Forward -> -rx swings forward, +rx swings back/bends knee!
    poseBone(B['upperleg01.L'], -s * 0.56, 0, -0.02);
    poseBone(B['upperleg01.R'],  s * 0.56, 0,  0.02);
    poseBone(B['lowerleg01.L'], Math.max(0, c) * 0.72 + 0.04, 0, 0);
    poseBone(B['lowerleg01.R'], Math.max(0, -c) * 0.72 + 0.04, 0, 0);
    poseBone(B['foot.L'], -Math.max(0, c) * 0.24, 0, 0);
    poseBone(B['foot.R'], -Math.max(0, -c) * 0.24, 0, 0);

    // 2. Natural Torso Stride Bob, Idle Weight-Shift, Forward Sprint Lean & Calm Breathing
    const breath = Math.sin(time * 2.4 + seed);
    const idleShift = walkIntensity < 0.15 ? Math.sin(time * 1.15 + seed) * 0.028 : 0;
    const sprintLean = walkIntensity > 1.05 ? 0.12 : (walkIntensity * 0.075);
    if (hd.rigRoot) {
      hd.rigRoot.position.y = hd.baseRigY + Math.abs(s) * 0.042 + breath * 0.007;
    }
    poseBone(B['spine03'], sprintLean + breath * 0.016, -s * 0.09, s * 0.04 + idleShift);
    poseBone(B['spine01'], breath * 0.022, -s * 0.06, -idleShift * 0.5);

    // 3. Expressive Natural Arms (Bring A-pose down smoothly by +/-0.55 rad around Z!)
    const targetWave = (opts.waving && !hd.holdLantern) ? 1 : 0;
    hd.smoothWave += (targetWave - hd.smoothWave) * 0.14;

    if (opts.celebrating) {
      // Joyful both-arms-raised Moroccan victory cheer!
      const sway = Math.sin(time * 12) * 0.12;
      poseBone(B['upperarm01.L'], -0.35, 0,  1.65 + sway);
      poseBone(B['lowerarm01.L'], -0.35, 0,  0.15);
      poseBone(B['upperarm01.R'], -0.35, 0, -1.65 - sway);
      poseBone(B['lowerarm01.R'], -0.35, 0, -0.15);
      if (hd.lanternG) hd.lanternG.rotation.z = Math.sin(time * 14) * 0.22;
    } else {
      // Left arm natural swing (or friendly Moroccan greeting wave while right hand holds Golden Lantern!)
      if (opts.heroGreet) {
        const gOsc = Math.sin(time * 10.5) * 0.34;
        poseBone(B['upperarm01.L'], -0.35, 0, 1.52);
        poseBone(B['lowerarm01.L'], -0.62, 0, gOsc);
      } else {
        poseBone(B['upperarm01.L'],  s * 0.46, 0, -0.56);
        poseBone(B['lowerarm01.L'], -0.22 - Math.max(0, -s) * 0.44, 0, 0);
      }

      // Right arm: Hold Golden Lantern, Friendly Wave, or Natural Swing
      if (hd.holdLantern) {
        poseBone(B['upperarm01.R'], -0.36 - s * 0.14, 0, 0.50);
        poseBone(B['lowerarm01.R'], -0.82 - Math.abs(s) * 0.08, 0, 0);
        if (hd.lanternG) hd.lanternG.rotation.z = Math.sin(time * 4.6) * 0.14 - s * 0.16;
      } else if (hd.smoothWave > 0.02) {
        const w = hd.smoothWave;
        const wOsc = Math.sin(time * 9.5 + seed) * 0.34;
        poseBone(B['upperarm01.R'], (-s * 0.46) * (1 - w) + (-0.32) * w, 0, 0.56 * (1 - w) + (-1.45) * w);
        poseBone(B['lowerarm01.R'], (-0.22) * (1 - w) + (-0.65) * w, 0, wOsc * w);
      } else {
        poseBone(B['upperarm01.R'], -s * 0.46, 0, 0.56);
        poseBone(B['lowerarm01.R'], -0.22 - Math.max(0, s) * 0.44, 0, 0);
      }
    }

    // 4. Lifelike Head Curiosity Look-Around & Subtle Nod
    const headYaw = walkIntensity > 0.2
      ? Math.sin(time * 1.4 + seed) * 0.09
      : Math.sin(time * 0.85 + seed) * 0.26;
    const headPitch = Math.sin(time * 1.6 + seed) * 0.045;
    poseBone(B['neck01'], headPitch * 0.4, headYaw * 0.4, 0);
    poseBone(B['head'], headPitch * 0.6, headYaw * 0.6, Math.sin(time * 0.7 + seed) * 0.03);
  }

  return {
    ARCHETYPES,
    preloadAll,
    loadArchetype,
    parseGLB,
    buildCharacter,
    animateCharacter,
    hasArchetype(key) { return !!cache[key]; },
    isAnyReady() { return ARCHETYPES.some(k => !!cache[k]); },
    isSharedGeo(g) { return sharedGeoSet.has(g); },
    isSharedTex(t) { return sharedTexSet.has(t); },
    isSharedMat(m) { return sharedMatSet.has(m); },
    getStats() {
      return {
        loaded: Object.keys(cache),
        sharedGeos: sharedGeoSet.size,
        sharedTexs: sharedTexSet.size,
        sharedMats: sharedMatSet.size
      };
    }
  };
})();

/* =========================================================================
   TitleHero3D v23.0 — Live Interactive 360° MakeHuman Hero Preview Pedestal
   Runs ONLY while #screen-title is visible (zero gameplay FPS overhead!)
   ========================================================================= */
window.TitleHero3D = (function () {
  let renderer = null, scene = null, camera = null, canvas = null;
  let pedestalGroup = null, heroNode = null, orbitRingGroup = null;
  let rafId = null, active = false, startTime = 0;
  let curHero = 'youssef', curOutfit = 'emerald';
  let userYaw = 0.25, dragging = false, lastX = 0, downX = 0, movedPx = 0, spinBoost = 0, waveTimer = 0;
  let lastBuiltSig = '';
  const clothCache = Object.create(null);

  function makeMiniClothTex(col, trim, isScarf) {
    const key = (isScarf ? 's_' : 'r_') + col.getHexString() + '_' + trim.getHexString();
    if (clothCache[key]) return clothCache[key];
    const S = 128;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#' + col.getHexString();
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(255,255,255,0.075)';
    for (let y = 0; y < S; y += 4) ctx.fillRect(0, y, S, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < S; x += 4) ctx.fillRect(x, 0, 1.5, S);
    ctx.fillStyle = '#' + trim.getHexString();
    ctx.globalAlpha = 0.28;
    for (let y = 0; y < S; y += 24) ctx.fillRect(0, y, S, 2);
    ctx.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    clothCache[key] = t;
    return t;
  }

  function buildPreviewLantern(opts, uniformScale) {
    const inv = 1 / Math.max(0.25, uniformScale || 1);
    const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimColor || 0xffd56b, metalness: 0.78, roughness: 0.22 });
    const lg = new THREE.Group();
    lg.scale.setScalar(inv * 0.92);
    lg.position.set(0, -0.02 * inv, 0.04 * inv);
    lg.rotation.x = 1.15;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 10), trimMat); handle.position.y = 0.11;
    const cage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.082, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffb703, emissiveIntensity: 1.65, roughness: 0.2 })
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.08, 6), trimMat); cap.position.y = 0.105;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.072, 0.032, 6), trimMat); base.position.y = -0.095;
    lg.add(handle, cage, cap, base);
    return lg;
  }

  function rebuildHero() {
    if (!scene || !window.MHLoader) return;
    const key = curHero === 'amina' ? 'girl' : 'boy';
    if (!window.MHLoader.hasArchetype(key)) return;
    const sig = curHero + ':' + curOutfit;
    if (sig === lastBuiltSig && heroNode) return;
    lastBuiltSig = sig;

    if (heroNode) {
      pedestalGroup.remove(heroNode);
      heroNode = null;
    }
    const outfit = window.GameArt ? window.GameArt.getOutfit(curOutfit) : { robe: '#158a6a', robeAmina: '#0f9678', scarf: '#f0b63a', trim: '#ffd86b' };
    heroNode = window.MHLoader.buildCharacter({
      isHero: true,
      mhArchetype: key,
      gender: key,
      castShadow: false,
      scale: 1.0,
      robeColor: new THREE.Color(curHero === 'amina' ? outfit.robeAmina : outfit.robe),
      trimColor: new THREE.Color(outfit.trim),
      headColor: new THREE.Color(outfit.scarf),
      headwear: curHero === 'amina' ? 'hijab' : 'fez',
      lashes: curHero === 'amina',
      holdLantern: true
    }, {
      getRobeTex: (rc, tc) => makeMiniClothTex(rc, tc, false),
      getScarfTex: (hc, tc) => makeMiniClothTex(hc, tc, true),
      buildPropForHand: buildPreviewLantern
    });
    if (heroNode) {
      pedestalGroup.add(heroNode);
      waveTimer = 1.45;
      spinBoost = 0.85;
      const hint = document.getElementById('title-hero-3d-status');
      if (hint) hint.textContent = '✨ اسحب للتدوير 360° • انقر على البطل للتحية 👋';
    }
  }

  function init(canvasEl) {
    canvas = canvasEl;
    if (!canvas || typeof THREE === 'undefined' || !window.MHLoader) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.setSize(canvas.clientWidth || 280, canvas.clientHeight || 220, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, (canvas.clientWidth || 280) / Math.max(1, canvas.clientHeight || 220), 0.1, 20);
      camera.position.set(0, 0.84, 2.38);
      camera.lookAt(0, 0.64, 0);

      // Warm Moroccan Studio Portrait 3-Point Lighting
      scene.add(new THREE.HemisphereLight(0xdbeafe, 0x5c3a1d, 1.05));
      const keyL = new THREE.DirectionalLight(0xfff1d6, 1.25);
      keyL.position.set(1.8, 2.8, 2.6);
      scene.add(keyL);
      const rimL = new THREE.DirectionalLight(0xffcf6b, 0.72);
      rimL.position.set(-2.0, 1.8, -2.2);
      scene.add(rimL);

      pedestalGroup = new THREE.Group();
      // Octagonal Moroccan Zellij & Gold Pedestal
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.54, 0.11, 8),
        new THREE.MeshStandardMaterial({ color: 0x12325e, roughness: 0.35, metalness: 0.25 })
      );
      base.position.y = -0.055;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.022, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.82, roughness: 0.2 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.002;
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 24),
        new THREE.MeshBasicMaterial({ color: 0x1cc795, transparent: true, opacity: 0.22 })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.004;
      pedestalGroup.add(base, rim, glow);
      scene.add(pedestalGroup);

      // Orbiting 3D Golden Starlight Motes circling the Moroccan Studio Pedestal
      orbitRingGroup = new THREE.Group();
      const sGeo = new THREE.OctahedronGeometry(0.028);
      const sMatGold = new THREE.MeshBasicMaterial({ color: 0xffe484 });
      const sMatEmer = new THREE.MeshBasicMaterial({ color: 0x5ff5be });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const m = new THREE.Mesh(sGeo, i % 2 === 0 ? sMatGold : sMatEmer);
        m.position.set(Math.cos(ang) * 0.56, 0.22 + (i % 3) * 0.34, Math.sin(ang) * 0.56);
        orbitRingGroup.add(m);
      }
      scene.add(orbitRingGroup);

      // Interactive 360° Pointer Drag-to-Spin + Tap-to-Wave Greeting!
      canvas.addEventListener('pointerdown', e => {
        dragging = true; lastX = e.clientX; downX = e.clientX; movedPx = 0;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      });
      canvas.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        movedPx += Math.abs(dx);
        userYaw += dx * 0.014;
        lastX = e.clientX;
      });
      const endDrag = (e) => {
        if (dragging && e && e.type === 'pointerup' && movedPx < 8) {
          waveTimer = 1.45;
          spinBoost = 0.65;
          if (window.SoundFX) {
            window.SoundFX.unlock();
            if (window.SoundFX.greet) window.SoundFX.greet();
          }
        }
        dragging = false;
      };
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);

      window.MHLoader.preloadAll(loadedKey => {
        if (loadedKey === 'boy' || loadedKey === 'girl') rebuildHero();
      });
      startTime = performance.now();
      return true;
    } catch {
      return false;
    }
  }

  function loop(now) {
    if (!active || !renderer) { rafId = null; return; }
    const t = (now - startTime) * 0.001;
    if (!heroNode) rebuildHero();
    if (pedestalGroup) {
      if (!dragging) userYaw += 0.0065 + spinBoost * 0.035;
      spinBoost *= 0.94;
      pedestalGroup.rotation.y = userYaw;
    }
    if (orbitRingGroup) {
      orbitRingGroup.rotation.y = -t * 0.72;
      orbitRingGroup.position.y = Math.sin(t * 2.1) * 0.04;
    }
    if (heroNode && window.MHLoader) {
      if (waveTimer > 0) waveTimer = Math.max(0, waveTimer - 0.016);
      const hopY = waveTimer > 1.05 ? Math.sin(((1.45 - waveTimer) / 0.40) * Math.PI) * 0.14 : 0;
      heroNode.position.y = hopY;
      window.MHLoader.animateCharacter(heroNode, t, 0.0, {
        seed: 0,
        celebrating: waveTimer > 1.08,
        heroGreet: waveTimer > 0 && waveTimer <= 1.08
      });
    }
    const w = canvas.clientWidth || 280;
    const h = canvas.clientHeight || 220;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  }

  return {
    init,
    setHero(heroId, outfitId) {
      curHero = heroId || 'youssef';
      curOutfit = outfitId || 'emerald';
      rebuildHero();
    },
    setActive(isAct) {
      active = !!isAct;
      if (active && renderer && !rafId) {
        rebuildHero();
        rafId = requestAnimationFrame(loop);
      } else if (!active && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  };
})();
