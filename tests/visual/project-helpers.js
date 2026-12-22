// G-PROJ captures (E3 batch 2): the project screens need a signed-in member with projects. The offline mock gives a
// user id only to vfda_staff (MOCK_STAFF_USER_ID, lib/auth/session.js), so two more dev servers run with the user id
// of a seed member; the header is the staff header, the page body is the member's. Seed: data/seed/01, 09, 11.
export const OWNER_PORT = 3103;
export const READER_PORT = 3104;
export const OWNER = `http://localhost:${OWNER_PORT}`;
export const READER = `http://localhost:${READER_PORT}`;
// Lena Park: owner of The Last Ferry (preparing), Quiet Harbour Blues (preparing) and Monsoon Signal (draft)
export const OWNER_USER_ID = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
// Daniel Okafor: view member of Rice and Salt
export const READER_USER_ID = '2985398f-7372-5d92-a85d-117c3a4b91e4';
export const LAST_FERRY = 'd74c8638-b266-5ed1-bc2c-ca130a0463da';
export const MONSOON = 'f1419149-4224-59e3-84d5-0697a882957c';
export const RICE_AND_SALT = 'acbcadc9-e8ae-5507-b207-6322f59faf0e';
