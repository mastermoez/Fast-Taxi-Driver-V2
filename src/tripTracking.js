import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TRIP_KEY = 'FAST_TAXI_ACTIVE_TRIP_V2';
export const GPS_TASK = 'FAST_TAXI_BACKGROUND_GPS_V2';

export const BASE_FARE = 5000;
export const FARE_PER_KM = 1000;

const toRad = value => value * Math.PI / 180;

function distanceMeters(a, b) {
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function calculateFare(distanceKm, surcharge = 0) {
  return BASE_FARE + Math.floor(distanceKm * FARE_PER_KM) +
    Math.max(0, Number(surcharge) || 0);
}

async function updateTripFromLocation(location) {
  const raw = await AsyncStorage.getItem(TRIP_KEY);
  if (!raw) return;

  const trip = JSON.parse(raw);
  if (trip.status !== 'running') return;

  const coords = location.coords;
  const accuracy = coords.accuracy ?? 999;

  if (accuracy > 20) return;

  const current = {
    latitude: coords.latitude,
    longitude: coords.longitude,
  };

  const previous = trip.lastLocation;

  if (previous) {
    const meters = distanceMeters(previous, current);
    const elapsed = Math.max(
      1,
      (location.timestamp - (trip.lastTimestamp || location.timestamp)) / 1000
    );
    const speed = typeof coords.speed === 'number' && Number.isFinite(coords.speed) && coords.speed >= 0 ? coords.speed : meters / elapsed;

    // GPS အမှားကြောင့် ကီလိုမီတာ မတက်စေရန် စစ်ထုတ်ခြင်း
    if (meters < 3 || speed < 1.2 || speed > 45) return;

    trip.distanceKm = (trip.distanceKm || 0) + meters / 1000;
  }

  trip.lastLocation = current;
  trip.lastTimestamp = location.timestamp;
  trip.updatedAt = Date.now();

  await AsyncStorage.setItem(TRIP_KEY, JSON.stringify(trip));

  const fare = calculateFare(trip.distanceKm, trip.surcharge);

  try {
    const oldId = await AsyncStorage.getItem('FAST_TAXI_NOTIFICATION_ID');
    if (oldId) await Notifications.cancelScheduledNotificationAsync(oldId);

    const newId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '🚕 Fast Taxi — ခရီးစဉ် သွားနေသည်',
        body: `ခရီးခ ${fare.toLocaleString()} ကျပ်  •  ${(trip.distanceKm || 0).toFixed(2)} KM`,
        data: { type: 'fast-taxi-trip' },
        sticky: true,
      },
      trigger: null,
    });

    await AsyncStorage.setItem('FAST_TAXI_NOTIFICATION_ID', newId);
  } catch (error) {
    // Notification မရလည်း GPS မှတ်တမ်းကို ဆက်သိမ်းထားမည်
  }
}

TaskManager.defineTask(GPS_TASK, async ({ data, error }) => {
  if (error || !data?.locations) return;

  for (const location of data.locations) {
    await updateTripFromLocation(location);
  }
});

export async function requestTripPermissions() {
  const foreground = await Location.requestForegroundPermissionsAsync();

  if (foreground.status !== 'granted') {
    throw new Error('GPS အသုံးပြုခွင့် မရသေးပါ။');
  }

  const background = await Location.requestBackgroundPermissionsAsync();

  if (background.status !== 'granted') {
    throw new Error('နောက်ခံ GPS အသုံးပြုခွင့် မရသေးပါ။ ဖုန်း Settings မှ ခွင့်ပြုပေးပါ။');
  }

  const notification = await Notifications.requestPermissionsAsync();

  await Notifications.setNotificationChannelAsync('fast-taxi-trip', {
    name: 'Fast Taxi ခရီးစဉ်',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });

  return {
    foreground: foreground.status,
    background: background.status,
    notification: notification.status,
  };
}

export async function startTripGPS() {
  const running = await Location.hasStartedLocationUpdatesAsync(GPS_TASK);
  if (running) return;

  await Location.startLocationUpdatesAsync(GPS_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 2000,
    distanceInterval: 3,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Fast Taxi ခရီးစဉ်',
      notificationBody: 'GPS ဖြင့် ခရီးအကွာအဝေးကို တိုင်းတာနေသည်',
      notificationColor: '#FFC928',
      killServiceOnDestroy: false,
    },
  });
}

export async function stopTripGPS() {
  const running = await Location.hasStartedLocationUpdatesAsync(GPS_TASK);
  if (running) {
    await Location.stopLocationUpdatesAsync(GPS_TASK);
  }

  const id = await AsyncStorage.getItem('FAST_TAXI_NOTIFICATION_ID');
  if (id) {
    await Notifications.cancelScheduledNotificationAsync(id);
    await AsyncStorage.removeItem('FAST_TAXI_NOTIFICATION_ID');
  }
}
