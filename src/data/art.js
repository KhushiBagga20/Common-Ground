/* Illustrations shared across pages: a sticker per hobby and a header per community */

import imgPhoto from '../assets/hobbies/hobby_photography_1786871191346.jpg';
import imgGuitar from '../assets/hobbies/hobby_guitar_1786871505903.jpg';
import imgPottery from '../assets/hobbies/hobby_pottery_1786871778302.jpg';
import imgRunning from '../assets/hobbies/hobby_running_1786871855685.jpg';
import imgFilm from '../assets/hobbies/hobby_film_1786871879712.jpg';
import imgAiml from '../assets/hobbies/hobby_aiml_1786872114650.jpg';
import imgDrawing from '../assets/hobbies/hobby_drawing_1786872318655.jpg';
import imgCooking from '../assets/hobbies/hobby_cooking_1786872493583.jpg';
import imgWriting from '../assets/hobbies/hobby_writing_1787487280393.jpg';
import imgBouldering from '../assets/hobbies/hobby_bouldering_1787487296150.jpg';
import imgDance from '../assets/hobbies/hobby_dance_1787487312624.jpg';
import imgChess from '../assets/hobbies/hobby_chess_1787487328552.png';
import imgGardening from '../assets/hobbies/hobby_gardening_1787487360591.jpg';
import imgGaming from '../assets/hobbies/hobby_gaming_1787487377877.jpg';
import imgFashion from '../assets/hobbies/hobby_fashion_1787487394290.jpg';
import imgWoodworking from '../assets/hobbies/hobby_woodworking_1787487410811.jpg';
import imgCycling from '../assets/hobbies/hobby_cycling_1787487427933.jpg';
import imgAstronomy from '../assets/hobbies/hobby_astronomy_1787487444421.jpg';
import imgCalligraphy from '../assets/hobbies/hobby_calligraphy_1787487461997.jpg';
import imgSkateboarding from '../assets/hobbies/hobby_skateboarding_1787487479158.jpg';

import commPhotoImg from '../assets/communities/comm_street_photo_1786874778448.jpg';
import commAcousticImg from '../assets/communities/comm_acoustic_1786874991573.jpg';
import commRunningImg from '../assets/communities/comm_running_1786875006787.jpg';
import commCinemaImg from '../assets/communities/comm_cinema_1786875039282.jpg';
import commBookNookImg from '../assets/communities/book_nook.png';
import commBoulderingImg from '../assets/communities/bouldering.png';
import commHomeBakersImg from '../assets/communities/home_bakers.png';
import commUrbanSketchersImg from '../assets/communities/urban_sketchers.png';

/** Sticker illustration for each hobby id */
export const hobbyArt = {
  photography: imgPhoto,
  guitar: imgGuitar,
  pottery: imgPottery,
  running: imgRunning,
  film: imgFilm,
  'ai-ml': imgAiml,
  drawing: imgDrawing,
  cooking: imgCooking,
  writing: imgWriting,
  bouldering: imgBouldering,
  dance: imgDance,
  chess: imgChess,
  gardening: imgGardening,
  gaming: imgGaming,
  fashion: imgFashion,
  woodworking: imgWoodworking,
  cycling: imgCycling,
  astronomy: imgAstronomy,
  calligraphy: imgCalligraphy,
  skateboarding: imgSkateboarding,
};

/** 16:9 header illustration for the communities that have one */
export const communityArt = {
  'street-photography': commPhotoImg,
  'acoustic-sessions': commAcousticImg,
  'couch-to-5k': commRunningImg,
  'cinema-club': commCinemaImg,
  'book-nook': commBookNookImg,
  'bouldering-crew': commBoulderingImg,
  'home-bakers': commHomeBakersImg,
  'urban-sketchers': commUrbanSketchersImg,
};
