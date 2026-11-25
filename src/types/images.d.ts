// Bundled images (`import photo from '…/photo.jpg'`) are a number that React Native's Image and expo-image accept as a source
declare module '*.jpg' {
  const source: number;
  export default source;
}
