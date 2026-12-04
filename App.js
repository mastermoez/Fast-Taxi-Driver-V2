import React, { useEffect, useState } from 'react';
import { Map as MapLibreMap, Camera } from '@maplibre/maplibre-react-native';
import FastTaxiOfflineMap from './modules/fast-taxi-offline-map';
import {
  SafeAreaView, View, Text, StyleSheet, ScrollView,
  Pressable, StatusBar, TextInput, Alert, AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  TRIP_KEY, BASE_FARE, FARE_PER_KM,
  calculateFare, requestTripPermissions,
  startTripGPS, stopTripGPS
} from './src/tripTracking';

const HISTORY_KEY = 'FAST_TAXI_TRIP_HISTORY_V2';

const EXTRA_OPTIONS = [
  { id: 'extra1000', name: 'အပိုကြေး', amount: 1000 },
  { id: 'extra2000', name: 'အပိုကြေး', amount: 2000 },
  { id: 'extra3000', name: 'အပိုကြေး', amount: 3000 },
  { id: 'extra5000', name: 'အပိုကြေး', amount: 5000 },
];

export default function App() {
  const [online, setOnline] = useState(false);
  const [trip, setTrip] = useState('idle');
  const [distance, setDistance] = useState(0);
  const [surcharge, setSurcharge] = useState(0);
  const [selectedExtras, setSelectedExtras] = useState([]);
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [gpsText, setGpsText] = useState('GPS မချိတ်ဆက်ရသေးပါ');
  const [gpsReady, setGpsReady] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [mapTileTemplate, setMapTileTemplate] = useState(null);
  const [mapStatus, setMapStatus] = useState('Myanmar Offline Map စတင်နေသည်...');

  useEffect(() => {
    let active = true;

    async function startOfflineMap() {
      try {
        setMapStatus('Offline Map ဖိုင်ကို စစ်ဆေးနေသည်...');
        const result = await FastTaxiOfflineMap.startBundled();

        if (active && result && result.tileTemplate) {
          setMapTileTemplate(result.tileTemplate);
          setMapStatus(result.message || 'Offline Map အသင့်ဖြစ်ပါပြီ');
        } else if (active) {
          setMapStatus('Offline Map ချိတ်ဆက်မရပါ');
        }
      } catch (error) {
        console.log('Offline Map startup error:', error);
        if (active) {
          setMapStatus('Offline Map ဖွင့်မရပါ: ' + (error?.message || 'Unknown error'));
        }
      }
    }

    startOfflineMap();

    return () => {
      active = false;
    };
  }, []);

  const fare = trip === 'idle' || trip === 'finished'
    ? 0
    : calculateFare(distance, surcharge);

  const totalFare = calculateFare(distance, surcharge);

  const tripLabel = {
    idle: 'ခရီးစဉ် မစတင်ရသေးပါ',
    running: 'ခရီးစဉ် သွားနေသည်',
    paused: 'ခရီးစဉ် ခေတ္တရပ်ထားသည်',
    finished: 'ခရီးစဉ် ပြီးဆုံးပါပြီ',
  };

  const formatMoney = value => Math.round(value).toLocaleString('en-US');
  const formatTime = value => {
    const h = Math.floor(value / 3600);
    const m = Math.floor((value % 3600) / 60);
    const s = value % 60;
    return h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  async function loadTrip() {
    try {
      const raw = await AsyncStorage.getItem(TRIP_KEY);
      if (!raw) return;

      const saved = JSON.parse(raw);
      setTrip(saved.status || 'idle');
      setDistance(saved.distanceKm || 0);
      setSurcharge(saved.surcharge || 0);
      setSelectedExtras(saved.extras || []);
      setStartedAt(saved.startedAt || null);
      setSeconds(saved.elapsedSeconds || 0);

      if (saved.status === 'running') {
        setGpsText('GPS ခရီးစဉ်ကို ဆက်လက်တိုင်းတာနေသည်');
        setGpsReady(true);
      }
    } catch (e) {
      console.log('Trip restore error:', e);
    }
  }

  useEffect(() => {
    loadTrip();
  }, []);

  useEffect(() => {
    if (trip !== 'running') return;

    const timer = setInterval(() => {
      setSeconds(old => old + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [trip]);

  useEffect(() => {
    const refresh = setInterval(async () => {
      if (AppState.currentState !== 'active') return;

      try {
        const raw = await AsyncStorage.getItem(TRIP_KEY);
        if (!raw) return;

        const saved = JSON.parse(raw);
        if (saved.status === 'running') {
          setDistance(saved.distanceKm || 0);
          setSurcharge(saved.surcharge || 0);
          setSelectedExtras(saved.extras || []);
        }
      } catch (e) {}
    }, 2000);

    return () => clearInterval(refresh);
  }, []);

  async function saveCurrentTrip(status, extra = {}) {
    const current = {
      status,
      distanceKm: distance,
      surcharge,
      extras: selectedExtras,
      startedAt,
      elapsedSeconds: seconds,
      updatedAt: Date.now(),
      ...extra,
    };

    await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(current));
    return current;
  }

  async function startNewTrip() {
    if (busy) return;
    setBusy(true);

    try {
      setGpsText('GPS ခွင့်ပြုချက် စစ်ဆေးနေသည်...');

      await requestTripPermissions();

      const now = Date.now();
      const newTrip = {
        status: 'running',
        distanceKm: 0,
        surcharge: 0,
        extras: [],
        startedAt: now,
        elapsedSeconds: 0,
        lastLocation: null,
        lastTimestamp: null,
      };

      await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(newTrip));

      setDistance(0);
      setSurcharge(0);
      setSelectedExtras([]);
      setSeconds(0);
      setStartedAt(now);

      await startTripGPS();

      setTrip('running');
      setGpsReady(true);
      setGpsText('GPS အလုပ်လုပ်နေသည်');
      setOnline(true);
    } catch (error) {
      setGpsReady(false);
      setGpsText('GPS ခွင့်ပြုချက် မရသေးပါ');
      Alert.alert('GPS ပြဿနာ', error.message || 'GPS ကို ဖွင့်၍မရပါ။');
    } finally {
      setBusy(false);
    }
  }

  async function pauseTrip() {
    if (busy) return;
    setBusy(true);

    try {
      await stopTripGPS();
      await saveCurrentTrip('paused', {
        lastLocation: null,
        lastTimestamp: null,
        elapsedSeconds: seconds,
      });

      setTrip('paused');
      setGpsReady(false);
      setGpsText('ခရီးစဉ် ခေတ္တရပ်ထားသည်');
    } catch (error) {
      Alert.alert('ပြဿနာ', error.message);
    } finally {
      setBusy(false);
    }
  }

  async function resumeTrip() {
    if (busy) return;
    setBusy(true);

    try {
      const raw = await AsyncStorage.getItem(TRIP_KEY);
      const saved = raw ? JSON.parse(raw) : {};

      saved.status = 'running';
      saved.lastLocation = null;
      saved.lastTimestamp = null;
      await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(saved));

      await startTripGPS();

      setTrip('running');
      setGpsReady(true);
      setGpsText('GPS အလုပ်လုပ်နေသည်');
    } catch (error) {
      Alert.alert('GPS ပြဿနာ', error.message || 'GPS ပြန်စ၍မရပါ။');
    } finally {
      setBusy(false);
    }
  }

  async function finishTrip() {
    if (busy) return;

    Alert.alert(
      'ခရီးစဉ် ပြီးဆုံးမည်',
      `စုစုပေါင်း ${formatMoney(totalFare)} ကျပ် ဖြင့် သိမ်းမလား။`,
      [
        { text: 'မလုပ်တော့ပါ', style: 'cancel' },
        {
          text: 'သိမ်းမည်',
          onPress: async () => {
            setBusy(true);
            try {
              await stopTripGPS();

              const completed = await saveCurrentTrip('finished', {
                finishedAt: Date.now(),
                finalFare: totalFare,
                lastLocation: null,
                lastTimestamp: null,
              });

              const oldHistory = await AsyncStorage.getItem(HISTORY_KEY);
              const history = oldHistory ? JSON.parse(oldHistory) : [];
              history.unshift(completed);
              await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history));

              setTrip('finished');
              setGpsReady(false);
              setGpsText('ခရီးစဉ် ပြီးဆုံးပါပြီ');
              setOnline(false);

              Alert.alert(
                'ခရီးစဉ် သိမ်းပြီးပါပြီ',
                `အကွာအဝေး ${distance.toFixed(2)} KM\nစုစုပေါင်း ${formatMoney(totalFare)} ကျပ်`
              );
            } catch (error) {
              Alert.alert('သိမ်းဆည်းမှု မအောင်မြင်ပါ', error.message);
            } finally {
              setBusy(false);
            }
          }
        }
      ]
    );
  }

  async function toggleExtra(item) {
    const exists = selectedExtras.some(x => x.id === item.id);
    const next = exists
      ? selectedExtras.filter(x => x.id !== item.id)
      : [...selectedExtras, item];

    const amount = next.reduce((sum, x) => sum + x.amount, 0);

    setSelectedExtras(next);
    setSurcharge(amount);

    const raw = await AsyncStorage.getItem(TRIP_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      saved.extras = next;
      saved.surcharge = amount;
      await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(saved));
    }
  }

  async function addCustomExtra() {
    const amount = Number(customAmount);

    if (!customName.trim() || !Number.isFinite(amount) || amount <= 0) {
      Alert.alert('စစ်ဆေးပါ', 'အပိုကြေးအမည်နဲ့ ငွေပမာဏ မှန်ကန်စွာ ထည့်ပါ။');
      return;
    }

    const item = {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      amount: Math.floor(amount),
    };

    const next = [...selectedExtras, item];
    const total = next.reduce((sum, x) => sum + x.amount, 0);

    setSelectedExtras(next);
    setSurcharge(total);
    setCustomName('');
    setCustomAmount('');

    const raw = await AsyncStorage.getItem(TRIP_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      saved.extras = next;
      saved.surcharge = total;
      await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(saved));
    }
  }

  async function removeExtra(item) {
    const next = selectedExtras.filter(x => x.id !== item.id);
    const amount = next.reduce((sum, x) => sum + x.amount, 0);

    setSelectedExtras(next);
    setSurcharge(amount);

    const raw = await AsyncStorage.getItem(TRIP_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      saved.extras = next;
      saved.surcharge = amount;
      await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(saved));
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#090E19" />

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>FAST <Text style={styles.yellow}>TAXI</Text></Text>
            <Text style={styles.subtitle}>DRIVER APP  •  V2</Text>
          </View>
          <Pressable
            style={[styles.onlineButton, online && styles.onlineActive]}
            onPress={() => setOnline(!online)}
          >
            <View style={[styles.dot, online && styles.greenDot]} />
            <Text style={styles.onlineText}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
          </Pressable>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>မင်္ဂလာပါ ယာဉ်မောင်း</Text>
          <Text style={styles.welcomeSub}>ယနေ့ ခရီးစဉ်များကို စတင်လိုက်ပါ</Text>
        </View>

        <View style={styles.map}>
          {mapTileTemplate ? (
            <MapLibreMap
              style={{ flex: 1 }}
              attribution={false}
              logo={false}
              mapStyle={{
                version: 8,
                sources: {
                  shortbread: {
                    type: 'vector',
                    tiles: [mapTileTemplate],
                    minzoom: 0,
                    maxzoom: 14
                  }
                },
                layers: [
                  {
                    id: 'background',
                    type: 'background',
                    paint: { 'background-color': '#142333' }
                  },
                  {
                    id: 'land',
                    type: 'fill',
                    source: 'shortbread',
                    'source-layer': 'land',
                    paint: { 'fill-color': '#263B46' }
                  },
                  {
                    id: 'water-polygons',
                    type: 'fill',
                    source: 'shortbread',
                    'source-layer': 'water_polygons',
                    paint: { 'fill-color': '#102E46' }
                  },
                  {
                    id: 'ocean',
                    type: 'fill',
                    source: 'shortbread',
                    'source-layer': 'ocean',
                    paint: { 'fill-color': '#0D263D' }
                  },
                  {
                    id: 'street-polygons',
                    type: 'fill',
                    source: 'shortbread',
                    'source-layer': 'street_polygons',
                    minzoom: 11,
                    paint: { 'fill-color': '#526477' }
                  },
                  {
                    id: 'water-lines',
                    type: 'line',
                    source: 'shortbread',
                    'source-layer': 'water_lines',
                    paint: {
                      'line-color': '#245477',
                      'line-width': 1.5
                    }
                  },
                  {
                    id: 'boundaries',
                    type: 'line',
                    source: 'shortbread',
                    'source-layer': 'boundaries',
                    paint: {
                      'line-color': '#D1A85C',
                      'line-width': 1,
                      'line-opacity': 0.65
                    }
                  },
                  {
                    id: 'streets',
                    type: 'line',
                    source: 'shortbread',
                    'source-layer': 'streets',
                    minzoom: 14,
                    paint: {
                      'line-color': '#A8B5C2',
                      'line-width': 1
                    }
                  }
                ]
              }}
            >
              <Camera
                initialViewState={{
                  center: [96.1951, 16.8661],
                  zoom: 6.5
                }}
              />
            </MapLibreMap>
          ) : (
            <View style={styles.mapLoading}>
              <Text style={styles.mapLoadingTitle}>FAST TAXI OFFLINE MAP</Text>
              <Text style={styles.mapBottomText}>{mapStatus}</Text>
            </View>
          )}
          <View style={styles.mapTag}>
            <Text style={styles.mapTagText}>YANGON • MYANMAR</Text>
          </View>
        </View>

        <View style={styles.gpsRow}>
          <View style={styles.gpsIcon}><Text style={{color:'#FFC928'}}>◎</Text></View>
          <View style={{flex: 1}}>
            <Text style={styles.gpsTitle}>GPS စနစ်</Text>
            <Text style={styles.gpsSub}>{gpsText}</Text>
          </View>
          <View style={[styles.waitBadge, gpsReady && styles.gpsActive]}>
            <Text style={styles.waitText}>{gpsReady ? 'ACTIVE' : 'WAITING'}</Text>
          </View>
        </View>

        <View style={styles.fareCard}>
          <View style={styles.fareTop}>
            <Text style={styles.fareLabel}>လက်ရှိ ကျသင့်ငွေ</Text>
            <Text style={styles.currency}>MMK</Text>
          </View>
          <Text style={styles.fareAmount}>
            {formatMoney(fare)} <Text style={styles.kyat}>ကျပ်</Text>
          </Text>
          <View style={styles.fareDivider} />
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{distance.toFixed(2)} <Text style={styles.statUnit}>KM</Text></Text>
              <Text style={styles.statLabel}>ခရီးအကွာအဝေး</Text>
            </View>
            <View style={styles.statLine} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{formatTime(seconds)}</Text>
              <Text style={styles.statLabel}>ကြာချိန်</Text>
            </View>
          </View>
        </View>

        <View style={styles.rateInfo}>
          <Text style={styles.rateText}>အခြေခံခ ၅,၀၀၀ ကျပ်  •  ၁ KM = ၁,၀၀၀ ကျပ်</Text>
        </View>

        <View style={styles.extraCard}>
          <Text style={styles.sectionTitle}>အပိုကြေး / ဒမမ်း</Text>
          <Text style={styles.extraHint}>လိုအပ်သည့် အပိုကြေးများကို နှိပ်ပြီး ပေါင်းထည့်ပါ</Text>

          <View style={styles.extraGrid}>
            {EXTRA_OPTIONS.map(item => {
              const selected = selectedExtras.some(x => x.id === item.id);
              return (
                <Pressable
                  key={item.id}
                  style={[styles.extraButton, selected && styles.extraSelected]}
                  onPress={() => toggleExtra(item)}
                >
                  <Text style={[styles.extraButtonText, selected && styles.extraSelectedText]}>
                    {selected ? '✓ ' : '+ '}
                    {formatMoney(item.amount)} Ks
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.customTitle}>ကိုယ်တိုင် အပိုကြေးထည့်ရန်</Text>
          <TextInput
            style={styles.customInput}
            placeholder="အပိုကြေးအမည်"
            placeholderTextColor="#75849A"
            value={customName}
            onChangeText={setCustomName}
          />
          <View style={styles.customRow}>
            <TextInput
              style={[styles.customInput, {flex:1}]}
              placeholder="ငွေပမာဏ (ကျပ်)"
              placeholderTextColor="#75849A"
              keyboardType="numeric"
              value={customAmount}
              onChangeText={setCustomAmount}
            />
            <Pressable style={styles.addButton} onPress={addCustomExtra}>
              <Text style={styles.addButtonText}>+ ထည့်မည်</Text>
            </Pressable>
          </View>

          {selectedExtras.length > 0 && (
            <View style={styles.selectedList}>
              <Text style={styles.selectedTitle}>ရွေးထားသော အပိုကြေးများ</Text>
              {selectedExtras.map(item => (
                <View key={item.id} style={styles.selectedItem}>
                  <Text style={styles.selectedName}>{item.name}</Text>
                  <Text style={styles.selectedAmount}>{formatMoney(item.amount)} Ks</Text>
                  <Pressable onPress={() => removeExtra(item)}>
                    <Text style={styles.removeText}>✕</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <View style={styles.surchargeTotal}>
            <Text style={styles.surchargeLabel}>အပိုကြေး စုစုပေါင်း</Text>
            <Text style={styles.surchargeValue}>{formatMoney(surcharge)} ကျပ်</Text>
          </View>
        </View>

        <View style={styles.tripStatus}>
          <View style={[styles.dot, trip === 'running' && styles.greenDot]} />
          <Text style={styles.tripStatusText}>{tripLabel[trip]}</Text>
        </View>

        <View style={styles.controls}>
          {trip === 'idle' || trip === 'finished' ? (
            <Pressable
              style={[styles.startButton, busy && styles.disabled]}
              disabled={busy}
              onPress={startNewTrip}
            >
              <Text style={styles.startText}>{busy ? 'GPS စစ်ဆေးနေသည်...' : '▶  ခရီးစဉ် စတင်မည်'}</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                style={[styles.pauseButton, busy && styles.disabled]}
                disabled={busy}
                onPress={trip === 'paused' ? resumeTrip : pauseTrip}
              >
                <Text style={styles.pauseText}>
                  {trip === 'paused' ? '▶  ပြန်စမည်' : 'Ⅱ  ခေတ္တရပ်မည်'}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.finishButton, busy && styles.disabled]}
                disabled={busy}
                onPress={finishTrip}
              >
                <Text style={styles.finishText}>■  ပြီးဆုံး</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>ခရီးခ တွက်ချက်မှု</Text>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>အခြေခံခ</Text>
            <Text style={styles.summaryValue}>{formatMoney(BASE_FARE)} Ks</Text>
          </View>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>အကွာအဝေးခ</Text>
            <Text style={styles.summaryValue}>{formatMoney(Math.floor(distance * FARE_PER_KM))} Ks</Text>
          </View>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>ဒမမ်း / အပိုကြေး</Text>
            <Text style={styles.summaryValue}>{formatMoney(surcharge)} Ks</Text>
          </View>
          <View style={styles.fareDivider} />
          <View style={styles.summaryLine}>
            <Text style={styles.summaryGrandLabel}>စုစုပေါင်း</Text>
            <Text style={styles.summaryGrandValue}>{formatMoney(totalFare)} Ks</Text>
          </View>
        </View>

        <Text style={styles.footer}>FAST TAXI DRIVER V2 • MADE FOR MYANMAR</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090E19' },
  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#FFFFFF', fontSize: 25, fontWeight: '900', letterSpacing: 1.5 },
  yellow: { color: '#FFC928' },
  subtitle: { color: '#718096', fontSize: 10, letterSpacing: 2, marginTop: 3 },
  onlineButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#202A3A', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20 },
  onlineActive: { backgroundColor: '#12382D' },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#8993A4', marginRight: 7 },
  greenDot: { backgroundColor: '#28D69A' },
  onlineText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11 },
  welcome: { paddingHorizontal: 20, marginTop: 10, marginBottom: 15 },
  welcomeTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  welcomeSub: { color: '#8995A8', fontSize: 12, marginTop: 5 },
  map: { height: 520, marginHorizontal: 10, borderRadius: 18, backgroundColor: '#172638', overflow: 'hidden', position: 'relative' },
  mapLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#142333' },
  mapLoadingTitle: { color: '#FFC928', fontSize: 14, fontWeight: '900', marginBottom: 10 },
  mapGrid: { ...StyleSheet.absoluteFillObject, borderWidth: 1, borderColor: '#243B50' },
  road: { position: 'absolute', height: 9, backgroundColor: '#30465A', borderRadius: 8 },
  roadOne: { width: '120%', top: 70, left: -20, transform: [{rotate: '20deg'}] },
  roadTwo: { width: '120%', top: 125, left: -20, transform: [{rotate: '-18deg'}] },
  roadThree: { width: 230, top: 80, left: 100, transform: [{rotate: '75deg'}] },
  roadFour: { width: 190, top: 30, left: -25, transform: [{rotate: '75deg'}] },
  mapTag: { position: 'absolute', top: 12, left: 12, backgroundColor: '#101D2B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  mapTagText: { color: '#AFC3D8', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  mapPin: { position: 'absolute', top: 239, left: '50%', marginLeft: -21, width: 42, height: 42, borderRadius: 22, backgroundColor: '#FFC928', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF' },
  pinText: { fontSize: 20 },
  mapBottom: { position: 'absolute', bottom: 10, alignSelf: 'center', backgroundColor: '#101D2B', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  mapBottomText: { color: '#AFC3D8', fontSize: 10 },
  gpsRow: { marginHorizontal: 16, marginTop: 12, padding: 13, backgroundColor: '#131D2B', borderRadius: 14, flexDirection: 'row', alignItems: 'center' },
  gpsIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#203247', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  gpsTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  gpsSub: { color: '#8492A6', fontSize: 10, marginTop: 3 },
  waitBadge: { backgroundColor: '#30303A', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7 },
  gpsActive: { backgroundColor: '#12382D' },
  waitText: { color: '#F5C451', fontSize: 9, fontWeight: '800' },
  fareCard: { marginHorizontal: 16, marginTop: 14, padding: 18, backgroundColor: '#172235', borderRadius: 18, borderWidth: 1, borderColor: '#293A50' },
  fareTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fareLabel: { color: '#AAB7C9', fontSize: 13 },
  currency: { color: '#FFC928', fontSize: 11, fontWeight: '900' },
  fareAmount: { color: '#FFC928', fontSize: 43, fontWeight: '900', marginTop: 5 },
  kyat: { color: '#D4DCE7', fontSize: 15, fontWeight: '600' },
  fareDivider: { height: 1, backgroundColor: '#344257', marginVertical: 14 },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1 },
  statValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  statUnit: { color: '#FFC928', fontSize: 11 },
  statLabel: { color: '#8996A9', fontSize: 11, marginTop: 5 },
  statLine: { width: 1, height: 38, backgroundColor: '#344257', marginHorizontal: 15 },
  rateInfo: { marginHorizontal: 18, marginTop: 9 },
  rateText: { color: '#9CAAC0', fontSize: 11, textAlign: 'center' },
  extraCard: { marginHorizontal: 16, marginTop: 16, padding: 16, backgroundColor: '#131D2B', borderRadius: 16, borderWidth: 1, borderColor: '#293A50' },
  sectionTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  extraHint: { color: '#8492A6', fontSize: 11, marginTop: 5, marginBottom: 12 },
  extraGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  extraButton: { borderWidth: 1, borderColor: '#536780', borderRadius: 9, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: '#1B2A3D' },
  extraSelected: { backgroundColor: '#FFC928', borderColor: '#FFC928' },
  extraButtonText: { color: '#D8E3F0', fontSize: 12, fontWeight: '700' },
  extraSelectedText: { color: '#151A24' },
  customTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 19, marginBottom: 9 },
  customInput: { backgroundColor: '#202D40', borderWidth: 1, borderColor: '#35465D', borderRadius: 9, color: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 11, marginBottom: 9 },
  customRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addButton: { backgroundColor: '#FFC928', paddingHorizontal: 13, paddingVertical: 14, borderRadius: 9, marginBottom: 9 },
  addButtonText: { color: '#151A24', fontSize: 12, fontWeight: '900' },
  selectedList: { marginTop: 10 },
  selectedTitle: { color: '#AAB7C9', fontSize: 12, marginBottom: 8 },
  selectedItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#29384B' },
  selectedName: { flex: 1, color: '#FFFFFF', fontSize: 12 },
  selectedAmount: { color: '#FFC928', fontWeight: '700', marginRight: 15 },
  removeText: { color: '#FF7272', fontWeight: '900', padding: 5 },
  surchargeTotal: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 13 },
  surchargeLabel: { color: '#AAB7C9', fontSize: 12 },
  surchargeValue: { color: '#FFC928', fontWeight: '900', fontSize: 14 },
  tripStatus: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 15 },
  tripStatusText: { color: '#B7C3D2', fontSize: 12 },
  controls: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, gap: 10 },
  startButton: { flex: 1, backgroundColor: '#FFC928', padding: 16, borderRadius: 13, alignItems: 'center' },
  startText: { color: '#151A24', fontSize: 15, fontWeight: '900' },
  pauseButton: { flex: 1, backgroundColor: '#26374D', padding: 15, borderRadius: 13, alignItems: 'center' },
  pauseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  finishButton: { flex: 1, backgroundColor: '#A93642', padding: 15, borderRadius: 13, alignItems: 'center' },
  finishText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  disabled: { opacity: 0.5 },
  summaryCard: { marginHorizontal: 16, marginTop: 16, padding: 16, backgroundColor: '#172235', borderRadius: 15, borderWidth: 1, borderColor: '#293A50' },
  summaryTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', marginBottom: 10 },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  summaryLabel: { color: '#AAB7C9', fontSize: 12 },
  summaryValue: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  summaryGrandLabel: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  summaryGrandValue: { color: '#FFC928', fontWeight: '900', fontSize: 17 },
  footer: { color: '#526176', fontSize: 9, textAlign: 'center', marginTop: 20, marginBottom: 25, letterSpacing: 1 },
});
