/**
 * Gestion explicite et à la demande des permissions matérielles (Microphone, Caméra, Géolocalisation).
 * Règle stricte : aucune fonction de ce module ne s'exécute au chargement.
 * Chaque demande d'autorisation est déclenchée uniquement sur action explicite (clic utilisateur).
 */

export interface MediaPermissionResult {
  ok: boolean;
  stream?: MediaStream;
  errorMessage?: string;
}

export interface GeolocationPermissionResult {
  ok: boolean;
  latitude?: number;
  longitude?: number;
  errorMessage?: string;
}

export async function requestMicrophonePermission(
  userInitiated = true
): Promise<MediaPermissionResult> {
  if (!userInitiated) {
    return { ok: false, errorMessage: 'Autorisation microphone requise sur action utilisateur.' };
  }
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      errorMessage: 'Votre navigateur ne permet pas la capture microphone.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { ok: true, stream };
  } catch {
    return {
      ok: false,
      errorMessage: 'Permission microphone refusée ou matériel indisponible.',
    };
  }
}

export async function requestCameraAndMicPermission(
  options: { audio?: boolean; video?: boolean } = { audio: true, video: true },
  userInitiated = true
): Promise<MediaPermissionResult> {
  if (!userInitiated) {
    return { ok: false, errorMessage: 'Autorisation caméra/micro requise sur action utilisateur.' };
  }
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      errorMessage: 'API média non disponible dans ce navigateur.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: options.audio ?? true,
      video: options.video ?? true,
    });
    return { ok: true, stream };
  } catch {
    return {
      ok: false,
      errorMessage: 'Permission caméra ou microphone refusée ou appareil absent.',
    };
  }
}

export function requestGeolocationPermission(
  onResult: (result: GeolocationPermissionResult) => void,
  userInitiated = true
): void {
  if (!userInitiated) {
    onResult({
      ok: false,
      errorMessage: 'Autorisation GPS requise sur action utilisateur.',
    });
    return;
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onResult({
      ok: false,
      errorMessage: 'La géolocalisation n’est pas prise en charge par ce navigateur.',
    });
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      onResult({
        ok: true,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
    },
    () => {
      onResult({
        ok: false,
        errorMessage: 'Autorisation GPS refusée : mode exploration manuelle actif.',
      });
    }
  );
}
