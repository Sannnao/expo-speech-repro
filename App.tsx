import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';

const TEXT = 'Hello from expo speech.';

// Apps commonly look the voice up once and reuse it, like this cache.
let cachedVoice: string | undefined;

// Shows unhandled promise rejections (Speech.speak drops the native promise) in the on-screen log.
let report: (line: string) => void = () => {};
(globalThis as any).HermesInternal?.enablePromiseRejectionTracker?.({
  allRejections: true,
  onUnhandled: (_id: number, error: unknown) => report(`UNHANDLED REJECTION: ${String((error as Error)?.message ?? error)}`),
});

export default function App() {
  const [log, setLog] = useState<string[]>([]);
  const add = (line: string) => setLog((prev) => [...prev, `${new Date().toISOString().slice(11, 19)} ${line}`]);
  report = add;

  const callbacks = {
    onStart: () => add('onStart'),
    onDone: () => add('onDone'),
    onStopped: () => add('onStopped'),
    onError: (e: Error) => add(`onError: ${e?.message}`),
  };

  const speakDefault = () => {
    add('speak (no voice)');
    Speech.speak(TEXT, callbacks);
  };

  const speakWithVoice = async () => {
    if (!cachedVoice) {
      const voices = await Speech.getAvailableVoicesAsync();
      cachedVoice = voices.find((v) => v.language.startsWith('en'))?.identifier;
    }
    add(`speak (voice: ${cachedVoice ?? 'none'})`);
    Speech.speak(TEXT, { ...callbacks, voice: cachedVoice });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>expo-speech after activity recreation</Text>
      <Text>
        1. Enable Developer options › "Don't keep activities".{'\n'}
        2. Tap "Speak with voice": speech plays (onStart, onDone).{'\n'}
        3. Press Home, then reopen the app (the activity is destroyed and recreated; JS keeps running).{'\n'}
        4. Tap "Speak with voice" again: no speech, no callbacks, and an unhandled promise rejection
        (NullPointerException) in the log below. "Speak" is silent with no callbacks.
      </Text>
      <Button title="Speak" onPress={speakDefault} />
      <Button title="Speak with voice" onPress={speakWithVoice} />
      <Button title="Clear log" onPress={() => setLog([])} />
      <ScrollView style={styles.log}>
        {log.map((line, i) => (
          <Text key={i} style={styles.logLine}>
            {line}
          </Text>
        ))}
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 64, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 18, fontWeight: '600' },
  log: { flex: 1, marginTop: 8 },
  logLine: { fontFamily: 'monospace', fontSize: 12 },
});
