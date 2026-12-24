using System;
using UnityEngine;

namespace Lobo.UnityRuntime
{
    // Procedural audio synthesizer using AudioClip.Create (100% WebGL compatible, zero external files).
    public sealed class LoboAudioEngine : MonoBehaviour
    {
        private AudioSource _rainSource;
        private AudioSource _sfxSource;
        private AudioClip _rainClip;
        private AudioClip _heartbeatClip;
        private AudioClip _typeClip;
        private AudioClip _stampClip;
        private AudioClip _paperClip;
        private AudioClip _pinClip;
        private AudioClip _gavelClip;
        private AudioClip _alertClip;

        private bool _sfxEnabled = true;
        private bool _ambientEnabled = true;
        private float _sfxVolume = 0.72f;
        private float _ambientVolume = 0.32f;
        private float _rainIntensity = 0.7f;
        private int _heat = 20;
        private float _nextHeartbeat;
        private bool _initialized;
        private bool _audioUnlocked;

        private const int SampleRate = 22050;

        public void Initialize()
        {
            if (_initialized) return;
            _initialized = true;
            try
            {
                _rainSource = gameObject.AddComponent<AudioSource>();
                _rainSource.loop = true;
                _rainSource.playOnAwake = false;
                _rainSource.spatialBlend = 0f;

                _sfxSource = gameObject.AddComponent<AudioSource>();
                _sfxSource.loop = false;
                _sfxSource.playOnAwake = false;
                _sfxSource.spatialBlend = 0f;

                _rainClip = BuildRainClip();
                _heartbeatClip = BuildHeartbeatClip();
                _typeClip = BuildTypeClip();
                _stampClip = BuildStampClip();
                _paperClip = BuildPaperClip();
                _pinClip = BuildPinClip();
                _gavelClip = BuildGavelClip();
                _alertClip = BuildAlertClip();

                _rainSource.clip = _rainClip;
                UpdateRainState();
            }
            catch (Exception error)
            {
                Debug.LogWarning("Procedural audio unavailable: " + error.Message);
            }
        }

        public void Configure(bool sfxEnabled, bool ambientEnabled, float sfxVolume, float ambientVolume, float rainIntensity, int heat)
        {
            _sfxEnabled = sfxEnabled;
            _ambientEnabled = ambientEnabled;
            _sfxVolume = Mathf.Clamp01(sfxVolume);
            _ambientVolume = Mathf.Clamp01(ambientVolume);
            _rainIntensity = Mathf.Clamp01(rainIntensity);
            _heat = Mathf.Clamp(heat, 0, 100);
            UpdateRainState();
        }

        private void Update()
        {
            if (!_initialized || !_audioUnlocked || !_sfxEnabled || _heartbeatClip == null) return;
            float bpm = LoboClientRules.HeartbeatBpm(_heat);
            if (bpm <= 0f) return;
            if (Time.unscaledTime >= _nextHeartbeat)
            {
                float interval = Mathf.Max(0.45f, 60f / bpm);
                _nextHeartbeat = Time.unscaledTime + interval;
                float gain = Mathf.Lerp(0.18f, 0.45f, Mathf.InverseLerp(45f, 98f, _heat));
                PlayClip(_heartbeatClip, gain);
            }
        }

        private void UpdateRainState()
        {
            if (_rainSource == null || _rainClip == null || !_audioUnlocked) return;
            float target = _ambientEnabled ? _ambientVolume * _rainIntensity * 0.48f : 0f;
            _rainSource.volume = target;
            if (target > 0.005f && !_rainSource.isPlaying) _rainSource.Play();
            else if (target <= 0.005f && _rainSource.isPlaying) _rainSource.Pause();
        }

        // Unity WebGL requires an explicit user gesture before starting audio.
        public void UnlockOnUserGesture()
        {
            if (!_initialized) Initialize();
            _audioUnlocked = true;
            UpdateRainState();
        }

        public void StopAll()
        {
            if (_rainSource != null && _rainSource.isPlaying) _rainSource.Stop();
            if (_sfxSource != null && _sfxSource.isPlaying) _sfxSource.Stop();
        }

        private void OnDisable()
        {
            StopAll();
        }

        public void PlayTypewriter() => PlayClip(_typeClip, 0.22f);
        public void PlayStamp() => PlayClip(_stampClip, 0.55f);
        public void PlayPaperFlip() => PlayClip(_paperClip, 0.34f);
        public void PlayPin() => PlayClip(_pinClip, 0.38f);
        public void PlayGavel() => PlayClip(_gavelClip, 0.58f);
        public void PlayAlert() => PlayClip(_alertClip, 0.44f);

        private void PlayClip(AudioClip clip, float gain)
        {
            if (!_audioUnlocked || !_sfxEnabled || _sfxSource == null || clip == null) return;
            _sfxSource.PlayOneShot(clip, Mathf.Clamp01(gain * _sfxVolume));
        }

        private static AudioClip BuildRainClip()
        {
            int length = SampleRate * 3;
            var data = new float[length];
            var rng = new System.Random(217);
            float last = 0f;
            for (int i = 0; i < length; i++)
            {
                float white = (float)(rng.NextDouble() * 2.0 - 1.0);
                // Simple low-pass filter produces gentle muffled window rain.
                last = last * 0.88f + white * 0.12f;
                data[i] = Mathf.Clamp(last * 2.1f, -0.8f, 0.8f);
            }
            var clip = AudioClip.Create("LOBO Rain", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildHeartbeatClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.42f);
            var data = new float[length];
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float beat1 = t < 0.14f ? Mathf.Exp(-t * 28f) * Mathf.Sin(2f * Mathf.PI * 52f * t) : 0f;
                float beat2 = (t > 0.18f && t < 0.36f)
                    ? Mathf.Exp(-(t - 0.18f) * 32f) * Mathf.Sin(2f * Mathf.PI * 46f * (t - 0.18f)) * 0.72f
                    : 0f;
                data[i] = Mathf.Clamp((beat1 + beat2) * 0.9f, -1f, 1f);
            }
            var clip = AudioClip.Create("LOBO Heartbeat", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildTypeClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.045f);
            var data = new float[length];
            var rng = new System.Random(101);
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float env = Mathf.Exp(-t * 140f);
                float click = (float)(rng.NextDouble() * 2.0 - 1.0) * 0.65f + Mathf.Sin(2f * Mathf.PI * 980f * t) * 0.35f;
                data[i] = click * env * 0.55f;
            }
            var clip = AudioClip.Create("LOBO Type", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildStampClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.22f);
            var data = new float[length];
            var rng = new System.Random(202);
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float thud = Mathf.Exp(-t * 22f) * Mathf.Sin(2f * Mathf.PI * (120f - t * 220f) * t);
                float slap = Mathf.Exp(-t * 65f) * (float)(rng.NextDouble() * 2.0 - 1.0) * 0.55f;
                data[i] = Mathf.Clamp((thud * 0.8f + slap) * 0.85f, -1f, 1f);
            }
            var clip = AudioClip.Create("LOBO Stamp", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildPaperClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.16f);
            var data = new float[length];
            var rng = new System.Random(303);
            float prev = 0f;
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)length;
                float env = Mathf.Sin(t * Mathf.PI);
                float w = (float)(rng.NextDouble() * 2.0 - 1.0);
                float hp = w - prev * 0.65f;
                prev = w;
                data[i] = Mathf.Clamp(hp * env * 0.35f, -0.8f, 0.8f);
            }
            var clip = AudioClip.Create("LOBO Paper", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildPinClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.11f);
            var data = new float[length];
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float env = Mathf.Exp(-t * 48f);
                data[i] = (Mathf.Sin(2f * Mathf.PI * 1320f * t) * 0.6f + Mathf.Sin(2f * Mathf.PI * 2140f * t) * 0.4f) * env * 0.42f;
            }
            var clip = AudioClip.Create("LOBO Pin", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildGavelClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.36f);
            var data = new float[length];
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float env = Mathf.Exp(-t * 14f);
                float body = Mathf.Sin(2f * Mathf.PI * 165f * t) * 0.7f + Mathf.Sin(2f * Mathf.PI * 330f * t) * 0.3f;
                data[i] = Mathf.Clamp(body * env * 0.85f, -1f, 1f);
            }
            var clip = AudioClip.Create("LOBO Gavel", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildAlertClip()
        {
            int length = Mathf.RoundToInt(SampleRate * 0.32f);
            var data = new float[length];
            for (int i = 0; i < length; i++)
            {
                float t = i / (float)SampleRate;
                float freq = t < 0.16f ? 620f : 440f;
                float env = Mathf.Exp(-((t % 0.16f) * 14f));
                data[i] = Mathf.Sin(2f * Mathf.PI * freq * t) * env * 0.45f;
            }
            var clip = AudioClip.Create("LOBO Alert", length, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }
    }
}
