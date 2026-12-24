import React, { useState, useEffect, useRef } from 'react';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Col, DatePicker, Drawer, Form, Input, Popover, Row, Select, Space, TimePicker, Typography } from 'antd';
import TextArea from 'antd/es/input/TextArea';
import dayjs from 'dayjs';
import { formatMoscowDateTime, MOSCOW_TIMEZONE, moscowDateTime } from "../../../components/Helpers/DateTimeHelpers";
import UserStatusLucideIconsController from "../../CHARTS/components/UserStatusLucideIconsController";
import { formatSecondsAsTime } from "./claimTimeHelpers";
import TimeBankPanel from './TimeBankPanel';
import { PROD_AXIOS_INSTANCE } from '../../../API/API';
import { CSRF_TOKEN, ROUTE_PREFIX } from '../../../CONFIG/config';
import { checkClaimOverlaps, describeClaimConflicts } from './claimOverlapHelpers';
const { Option } = Select;


function nl2br(str) {
  if (typeof str !== 'string') return str;
  return str.split(/\r\n|\n|\r/).map((line, idx, arr) => (
    <React.Fragment key={idx}>
      {line}
      {idx < arr.length - 1 && <br />}
    </React.Fragment>
  ));
}

const isTruthyFlag = (value) => value === true || Number(value) === 1;

const parseClaimInfo = (info) => {
  if (!info) {
    return {};
  }

  if (typeof info === 'object') {
    return info;
  }

  try {
    return JSON.parse(info);
  } catch (e) {
    console.log('claim info parse error', e);
    return {};
  }
};


const ClaimEditorDrawer = (props) => {
  const [open, setOpen] = useState(false);
  const [overlapCheck, setOverlapCheck] = useState({ key: '', status: 'idle', conflicts: [] });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const submissionPending = useRef(false);
  const currentOverlapKey = useRef('');
  const [pageTitle, setPageTitle] = useState('');
  const [pageСolor, setPageColor] = useState('');

  const [itemId, setItemId] = useState(null);
  const [formType, setFormType] = useState(0);

  const [formUsers, setFormUsers] = useState([]); // all
  const [formDateRange, setFormDateRange] = useState([dayjs(), dayjs().endOf('day')]); // All
  const [isFullWorkDay, setIsFullWorkDay] = useState(false);
  const [usesTimeBank, setUsesTimeBank] = useState(true);

  const [formTargetPoint, setFormTargetPoint] = useState('');                              // 7, 8,
  const [formTargetAddress, setFormTargetAddress] = useState('');                          // 7, 8,
  const [formContactFace, setFormContactFace] = useState('');                              // 7, 8,
  const [formContactFacePhone, setFormContactFacePhone] = useState('');                    // 7, 8,
  const [formTask, setFormTask] = useState('');                                            // 7, 11, 8,
  const [formComment, setFormComment] = useState('');                                      // 7, 8, 10
  const [formSubwayCount, setFormSubwayCount] = useState(0);                             // 7, 8,
  const [formBusCount, setFormBusCount] = useState(0);                                   // 7, 8,

  const [formReason, setFormReason] = useState('');                                        // 9,

  const [formDescription, setFormDescription] = useState('');                              // 6,
  const [formDiseaseNumber, setFormDiseaseNumber] = useState('');                          // 6,
  
  const [formResult, setFormResult] = useState('');                                        // 11,
  
  const [baseUserList, setBaseUserList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersLoadError, setUsersLoadError] = useState('');
  const [userList, setUserList] = useState([]);
  const [acls, setAcls] = useState({});
  const [editMode, setEditMode] = useState('create');
  const [formValid, setFormValid] = useState(true);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferDateRange, setTransferDateRange] = useState([dayjs(), dayjs().endOf('day')]);

  const [MYID, setMYID] = useState(0);

  const [userCard, setUserCard] = useState(null);
  const [allowBack, setAllowBack] = useState(false);
  const [allowEdit, setAllowEdit] = useState(false);
  const [allowApprove, setAllowApprove] = useState(false);
  const [allowDecline, setAllowDecline] = useState(false);

  // const [personalModeUser, setPersonalModeUser] = useState(null);

  const currentUser = baseUserList.find((user) => Number(user?.id) === Number(MYID));
  const currentUserName = currentUser
      ? `${currentUser.surname ?? ''} ${currentUser.name ?? ''} ${currentUser.patronymic ?? ''}`.trim()
      : `#${MYID}`;
  const isPrivilegedUser = isTruthyFlag(props.current_user?.super) || isTruthyFlag(props.current_user?.is_admin);
  const selectAllMen = [13, 24].includes(Number(formType)) && (props.current_acls ?? []).some((acl) => Number(acl) === 156);
  const createUserIdFromProps = props.data?.user_id ?? props.data?.id;
  const canCreateForOtherUsers = userList.some((user) => Number(user?.value) !== Number(MYID));
  const shouldShowUserSelect = editMode === 'create' && (selectAllMen || canCreateForOtherUsers);
  const editedClaimUserId = props.data?.user_id;
  const effectiveFormUsers = editMode === 'create'
      ? (!shouldShowUserSelect ? [MYID] : selectAllMen
          ? formUsers.filter((id) => userList.some((user) => Number(user.value) === Number(id)))
          : formUsers)
      : (editedClaimUserId ? [editedClaimUserId] : formUsers);
  const selectedFullDayUsers = effectiveFormUsers
      .map((userId) => baseUserList.find((user) => Number(user?.id) === Number(userId)))
      .filter(Boolean);
  const selectedFullDayUser = effectiveFormUsers.length === 1
      ? baseUserList.find((user) => Number(user?.id) === Number(effectiveFormUsers[0]))
      : null;
  const selectedFullDaySchedule = selectedFullDayUser?.schedule?.skud_schedule;
  const isMultiUserFullWorkDay = effectiveFormUsers.length > 1;
  const userHasValidSchedule = (user) => (
      user?.schedule?.skud_schedule
      && Number.isFinite(Number(user.schedule.skud_schedule.start_time))
      && Number.isFinite(Number(user.schedule.skud_schedule.end_time))
  );
  const canUseFullWorkDay = Boolean(
      effectiveFormUsers.length > 0
      && formDateRange?.[0]
      && formDateRange?.[1]
      && selectedFullDayUsers.length === effectiveFormUsers.length
      && selectedFullDayUsers.every(userHasValidSchedule)
  );
  const effectiveItemId = itemId ?? props.data?.id;
  const isLocalTripClaim = Number(formType) === 8;
  const isShortVacationClaim = Number(formType) === 9;
  const isSingleDayTimeClaim = isLocalTripClaim || isShortVacationClaim;
  const isLongVacationClaim = [
    formType,
    props.data?.skud_current_state_id,
    props.data?.state_id,
    props.claim_type,
    props.allow_transfer ? 10 : null,
  ].some((value) => Number(value) === 10);
  const currentUserId = props.current_user?.id ?? MYID;
  const detailsHidden = editMode !== 'create' && props.data?.details_hidden;
  const transferClaimUserId = userCard?.user_id ?? props.data?.user_id;
  const transferClaimBossId = userCard?.boss_id ?? props.data?.boss_id;
  const canTransferByUserRelation = Boolean(
      isPrivilegedUser
      || Number(transferClaimUserId) === Number(currentUserId)
      || Number(transferClaimBossId) === Number(currentUserId)
  );
  const isVacationTransferAvailable = Boolean(
      editMode === 'read'
      && effectiveItemId
      && isLongVacationClaim
      && canTransferByUserRelation
      && Number(props.data?.state) !== 3
  );


  const onClose = () => {
    console.log('CLOSE TRIGGER');
    setEditMode('read');
    if (props.on_close){
      props.on_close();
    }
    setOpen(false);
  };

  useEffect(() => {
    if (props.opened && editMode === 'create') {
      const now = dayjs().tz(MOSCOW_TIMEZONE);
      setFormDateRange([now.startOf('minute'), now.endOf('day')]);
    }
  }, [props.opened, editMode]);

  useEffect(() => {
    if (props.opened){
      refreshForm();
      setUsesTimeBank(editMode === 'create' ? true : isTruthyFlag(props.data?.uses_time_bank));
      setSubmissionError('');
      setOpen(true);
    } else {
      return;
    }
    let title = "";
    let color = "#999999";
    if ((editMode === 'update' || editMode === 'read') && props.data){
      setUserCard(props.data);
      let res2 = parseClaimInfo(props.data.info);
      if (res2) {
        /// ДОделать тут
        if (res2.target_address){
          setFormTargetAddress(res2.target_address);
        };

        if (res2.contact_person){
          setFormContactFace(res2.contact_person);
        };
        if (res2.contact_phone){
          setFormContactFacePhone(res2.contact_phone);
        };

        if (res2.target_point){
          setFormTargetPoint(res2.target_point);
        };

        if (res2.task){
          setFormTask(res2.task);
        };
        if (res2.comment){
          setFormComment(res2.comment);
        };

        if (res2.subway_count){
          setFormSubwayCount(res2.subway_count);
        };
        if (res2.bus_count){
          setFormBusCount(res2.bus_count);
        };

        if (res2.reason){
          setFormReason(res2.reason);
        };
        if (res2.description){
          setFormDescription(res2.description);
        };

        if (res2.disease_number){
          setFormDiseaseNumber(res2.disease_number);
        };
        if (res2.result){
          setFormResult(res2.result);
        };
      }

      setFormDateRange([moscowDateTime(props.data.start), props.data.end ? moscowDateTime(props.data.end) : null]);
      setTransferDateRange([moscowDateTime(props.data.start), props.data.end ? moscowDateTime(props.data.end) : null]);
      setItemId(props.data.id);
      setFormType(props.data.skud_current_state_id);

      if (props.claim_types)
        {
          const q = props.claim_types.find((item)=> item.value === props.data.skud_current_state_id);
          title = q?.title ?? q?.label;
          color = q?.color;
        }
    } else if (editMode === 'create'){

        setItemId(null);
        refreshForm();
        setFormType(props.claim_type);
        if (props.claim_types)
        {
          const q = props.claim_types.find((item)=> item.value === props.claim_type);
          title = q?.title ?? q?.label;
          color = q?.color;
        }
        if (props.data) {
          const selectedUserId = props.data.user_id ?? props.data.id;
          if (selectedUserId) {
            setFormUsers([selectedUserId]);
          }
          if (props.data.start) {
            const parsedStart = moscowDateTime(props.data.start, 'DD.MM.YYYY');
            if (parsedStart) {
              setFormDateRange([parsedStart, parsedStart.endOf('day')]);
            }
          }
        }
    }

    setPageTitle(title);
    setPageColor(color);

  }, [props.opened, props.claim_type, props.claim_types, props.data, editMode]);
  useEffect(() => {
    setEditMode(props.mode);
  }, [props.mode]);
  useEffect(() => {
    setAcls(props.acl_base)
  }, [props.acl_base]);
  useEffect(() => {
    setMYID(props.my_id);
  }, [props.my_id]);
  useEffect(()=>{
    masterFilterUserList();
  },[baseUserList, acls, formType, props.current_user, props.current_acls, MYID]);
  useEffect(() => {
    if (editMode === 'create' && !selectAllMen && !canCreateForOtherUsers && MYID && !createUserIdFromProps) {
      setFormUsers([MYID]);
    }
  }, [editMode, selectAllMen, canCreateForOtherUsers, MYID, createUserIdFromProps]);
  useEffect(() => {
    if (effectiveFormUsers.length === 0) {
      setIsFullWorkDay(false);
    }
  }, [effectiveFormUsers]);
  useEffect(() => {
    if (!isFullWorkDay) {
      return;
    }

    if (!canUseFullWorkDay) {
      setIsFullWorkDay(false);
      return;
    }

    if (!isMultiUserFullWorkDay) {
      applyFullWorkDayRange();
    }
  }, [
    isFullWorkDay,
    canUseFullWorkDay,
    isMultiUserFullWorkDay,
    selectedFullDayUser?.id,
    selectedFullDaySchedule?.start_time,
    selectedFullDaySchedule?.end_time,
  ]);
  useEffect(() => {
    setAllowApprove(false);
    setAllowBack(false);
    setAllowDecline(false);
    setAllowEdit(false);
    if (editMode === 'read' && userCard){
      masterSetReadOptions();
    };
  }, [userCard, editMode, props.acl_base, MYID, props.current_user]);


  const masterSetReadOptions = () => {
    if (!userCard) {
      return;
    }

    const claimUserId = userCard.user_id ?? userCard.id;

    if (isPrivilegedUser) {
      setAllowBack(true);
      setAllowEdit(true);
      setAllowApprove(true);
      setAllowDecline(true);
      return;
    }

    if (!props.acl_base || !userCard.id_company) {
      return;
    }

    const claimTypeId = userCard.skud_current_state_id ?? userCard.skud_current_state?.id;
    const needApproved = Number(userCard.need_approved ?? userCard.skud_current_state?.need_approved ?? 0);
    const companyAcls = props.acl_base?.[userCard.id_company];
    const stateAcls = companyAcls?.[claimTypeId];
    if  (userCard.evaluated === 0 && Number(claimUserId) === Number(MYID) &&
        stateAcls &&
        stateAcls.includes('PERS_CLAIM_CREATE')
    ) {
        // Заявку можно отозвать вчера и если она не согласована
        if (!userCard.state !== 1){
          setAllowBack(true);
        }
        let start = dayjs(userCard.start).startOf('day').unix();
        let today = dayjs().startOf('day').unix();
        if (start > today){
          setAllowBack(true);
        }
    }

    if (stateAcls &&
        stateAcls.includes('ANY_CLAIM_UPDATE')
    ) {
        // фильтр, если есть привилегия создавать для всех в компании, добавляем в список
        setAllowEdit(true);
    } else if (Number(userCard.boss_id) === Number(MYID) &&
        stateAcls &&
        stateAcls.includes('TEAM_CLAIM_UPDATE')
    ) {
        // Если челик мой подчиненный и у меня есть права добавлять подчиненным
        setAllowEdit(true);
    } else if (Number(claimUserId) === Number(MYID) &&
        stateAcls &&
        stateAcls.includes('PERS_CLAIM_UPDATE')
    ) {
      setAllowEdit(true);
    }

    if (needApproved === 1)
    {
        // Согласовываем только те, что требуют согласования
        if (stateAcls &&
            stateAcls.includes('ANY_CLAIM_APPROVE')
        ) {
            // фильтр, если есть привилегия согласовывать кому угодно
            if (userCard.state !== 1){
              setAllowApprove(true);
              if (userCard.state !== 2) {
                setAllowDecline(true);
              }
            } else {
                let start = dayjs(userCard.start).startOf('day').unix();
                let today = dayjs().startOf('day').unix();
                if (start > today){
                  setAllowDecline(true);
                }
            }
        } else if (userCard.boss_id === MYID &&
            stateAcls &&
            stateAcls.includes('TEAM_CLAIM_APPROVE')
        ) {
            // Если челик мой подчиненный и у меня есть право ему согласовывать
            if (userCard.state !== 1){
              setAllowApprove(true);
              if (userCard.state !== 2) {
                setAllowDecline(true);
              }
            } else {
                let start = dayjs(userCard.start).startOf('day').unix();
                let today = dayjs().startOf('day').unix();
                if (start > today && userCard.state === 1){
                  setAllowDecline(true);
                }
            }
        } else if (Number(claimUserId) === Number(MYID) &&
            stateAcls &&
            stateAcls.includes('PERS_CLAIM_APPROVE')
        ) {
            if (userCard.state !== 1){
              setAllowApprove(true);
              if (userCard.state !== 2) {
                setAllowDecline(true);
              }
            } else {
                let start = dayjs(userCard.start).startOf('day').unix();
                let today = dayjs().startOf('day').unix();
                if (start > today && userCard.state === 1){
                  setAllowDecline(true);
                }
            }
        }
    }
  }

  const masterFilterUserList = ()=> {
    let filteredUsers = [];
    for (let i = 0; i < baseUserList.length; i++) {
      const userCard = baseUserList[i];
      if (selectAllMen) {
        if (Number(userCard.sex) === 1) filteredUsers.push(userCard);
      } else if (isPrivilegedUser) {
        filteredUsers.push(userCard);
      } else if (acls[userCard.id_company] &&
          acls[userCard.id_company][+formType] &&
          acls[userCard.id_company][+formType]?.includes('ANY_CLAIM_CREATE')
      ) {
        // фильтр, если есть привилегия создавать для всех в компании, добавляем в список
        filteredUsers.push(userCard);
        // setPersonalModeUser(null);
      } else if (userCard.boss_id === MYID && acls[userCard.id_company] &&
          acls[userCard.id_company][+formType] &&
          acls[userCard.id_company][+formType]?.includes('TEAM_CLAIM_CREATE')
      ) {
        // Если челик мой подчиненный и у меня есть права добавлять подчиненным
        filteredUsers.push(userCard);
        // setPersonalModeUser(null);
      } else if (userCard.id === MYID &&
          acls[userCard.id_company] &&
          acls[userCard.id_company][+formType] &&
          acls[userCard.id_company][+formType]?.includes('PERS_CLAIM_CREATE')
      ) {
        filteredUsers.push(userCard);
        // setPersonalModeUser(userCard);
      }
    }
      setUserList(filteredUsers.map((item)=>{
        return {
          'key': `userkey_${item.id}`,
          'value': item.id,
          'label': <div className={'sk-flex-space'}><div>{item.surname + " " + item.name + " " + item.patronymic}</div> <div>{item.id}</div></div>,
          'searchLabel': `${item.surname + " " + item.name + " " + item.patronymic + " " + item.id}`,
        }
      }));
    
  }

  useEffect(() => {
    if (!props.opened || editMode !== 'create' || !selectAllMen) {
      setBaseUserList(props.user_list ?? []);
      setUsersLoading(false);
      setUsersLoadError('');
      return;
    }
    // Page lists may be filtered or omit sex. Use the complete claim directory.
    const controller = new AbortController();
    setBaseUserList([]);
    setUsersLoading(true);
    setUsersLoadError('');
    PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getusers`, {
      data: {}, _token: CSRF_TOKEN,
    }, { signal: controller.signal }).then((response) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(response.data?.content)) throw new Error('Invalid employee directory');
      setBaseUserList(response.data.content);
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setUsersLoadError(error.response?.data?.message || 'Не удалось загрузить полный список сотрудников. Откройте заявку повторно.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setUsersLoading(false);
    });
    return () => controller.abort();
  }, [props.opened, props.user_list, editMode, selectAllMen]);

  const refreshForm = () => {
    setFormUsers([]);
    setIsFullWorkDay(false);
    setFormTargetPoint('');
    setFormTargetAddress('');
    setFormContactFace('');
    setFormContactFacePhone('');
    setFormTask('');
    setFormComment('');
    setFormSubwayCount(0);
    setFormBusCount(0);
    setFormReason('');
    setFormDescription('');
    setFormDiseaseNumber('');
    setFormResult('');
  }

  const applyScheduleSecondsToDate = (date, seconds) => {
    return date.clone().startOf('day').add(Number(seconds), 'second');
  };

  const getFullWorkDayRangeForUser = (user, dateRange) => {
    const schedule = user?.schedule?.skud_schedule;

    return [
      applyScheduleSecondsToDate(dateRange[0], schedule.start_time),
      applyScheduleSecondsToDate(dateRange[1], schedule.end_time),
    ];
  };

  const applyFullWorkDayRange = () => {
    if (!canUseFullWorkDay || !selectedFullDayUser) {
      return;
    }

    const nextRange = getFullWorkDayRangeForUser(selectedFullDayUser, formDateRange);

    if (
        nextRange[0].valueOf() !== formDateRange[0].valueOf()
        || nextRange[1].valueOf() !== formDateRange[1].valueOf()
    ) {
      setFormDateRange(nextRange);
    }
  };

  const handleDateOnlyRangeChange = (dates) => {
    if (!dates) {
      setFormDateRange(dates);
      return;
    }

    setFormDateRange([dates[0].startOf('day'), dates[1].endOf('day')]);
  };

  const handleLocalTripDateChange = (date) => {
    if (!date) {
      setFormDateRange([null, null]);
      return;
    }

    const currentStart = formDateRange?.[0] ?? dayjs();
    const currentEnd = formDateRange?.[1] ?? currentStart;

    setFormDateRange([
      date.hour(currentStart.hour()).minute(currentStart.minute()).second(0),
      date.hour(currentEnd.hour()).minute(currentEnd.minute()).second(0),
    ]);
  };

  const handleLocalTripStartTimeChange = (time) => {
    if (!time) {
      return;
    }

    const baseDate = formDateRange?.[0] ?? dayjs();
    const currentEnd = formDateRange?.[1] ?? baseDate;

    setFormDateRange([
      baseDate.hour(time.hour()).minute(time.minute()).second(0),
      currentEnd,
    ]);
  };

  const handleLocalTripEndTimeChange = (time) => {
    if (!time) {
      return;
    }

    const baseDate = formDateRange?.[0] ?? dayjs();

    setFormDateRange([
      formDateRange?.[0] ?? baseDate,
      baseDate.hour(time.hour()).minute(time.minute()).second(0),
    ]);
  };

  const handleToggleFullWorkDay = () => {
    if (isFullWorkDay) {
      setIsFullWorkDay(false);
      return;
    }

    applyFullWorkDayRange();
    setIsFullWorkDay(true);
  };

  const buildClaimInfo = () => {
    let res2 = {};
    const normalizedSubwayCount = Number(formSubwayCount);
    const normalizedBusCount = Number(formBusCount);

    if (formTargetPoint?.trim()){
      res2.target_point = formTargetPoint;
    };
    if (formTargetAddress?.trim()){
      res2.target_address = formTargetAddress;
    };
    if (formContactFace?.trim()){
      res2.contact_person = formContactFace;
    };
    if (formContactFacePhone?.trim()){
      res2.contact_phone = formContactFacePhone;
    };
    if (formTask?.trim()){
      res2.task = formTask;
    };
    if (formComment?.trim()){
      res2.comment = formComment;
    };
    if ((formType === 7 || formType === 8) && Number.isFinite(normalizedSubwayCount) && normalizedSubwayCount >= 0){
      res2.subway_count = normalizedSubwayCount;
    };
    if ((formType === 7 || formType === 8) && Number.isFinite(normalizedBusCount) && normalizedBusCount >= 0){
      res2.bus_count = normalizedBusCount;
    };
    if (formReason?.trim()){
      res2.reason = formReason;
    };
    if (formDescription?.trim()){
      res2.description = formDescription;
    };
    if (formDiseaseNumber?.trim()){
      res2.disease_number = formDiseaseNumber;
    };
    if (formResult?.trim()){
      res2.result = formResult;
    };

    return res2;
  };

  const buildClaimPayload = (dateRange = formDateRange, users = effectiveFormUsers) => {
    let result = {};
    result.start = dateRange[0].format('YYYY-MM-DD HH:mm:ss');
    if (formType === 11 || formType === 13 || (formType === 24 && !usesTimeBank)){
      result.end = dateRange[1].clone().endOf('day').format('YYYY-MM-DD HH:mm:ss');
    } else {
      result.end = dateRange[1].format('YYYY-MM-DD HH:mm:ss');

    }
    result.users = users;
    result.skud_current_state_id = formType;
    result.state = 0;
    result.days_count = dateRange[1].diff(dateRange[0], 'day') + 1;
    if (!detailsHidden) result.info = buildClaimInfo();
    result.uses_time_bank = Number(formType) === 24 && usesTimeBank;

    return result;
  };

  const buildSubmissionClaims = () => {
    const result = buildClaimPayload();
    if (itemId && editMode !== 'create') result.id = itemId;
    if (editMode === 'create' && isFullWorkDay && effectiveFormUsers.length > 1) {
      return selectedFullDayUsers.map((user) => {
        const range = getFullWorkDayRangeForUser(user, formDateRange);
        return { ...result, users: [user.id], start: range[0].format('YYYY-MM-DD HH:mm:ss'), end: range[1].format('YYYY-MM-DD HH:mm:ss') };
      });
    }
    return [result];
  };

  const hasValidClaimPeriod = Boolean(
    effectiveFormUsers.length && Number(formType) > 0
    && formDateRange?.[0]?.isValid?.() && formDateRange?.[1]?.isValid?.()
    && !formDateRange[1].isBefore(formDateRange[0])
    && (!isFullWorkDay || canUseFullWorkDay)
  );
  const isTimedClaim = isSingleDayTimeClaim
    || (formType === 7 && !(isFullWorkDay && isMultiUserFullWorkDay))
    || (Number(formType) === 24 && usesTimeBank);
  const claimDateFormat = isTimedClaim ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD';
  // The form sends the selected values as Moscow date and time without an offset.
  const moscowNow = dayjs().tz(MOSCOW_TIMEZONE).format(claimDateFormat);
  const hasPastClaimDate = editMode === 'create' && Number(formType) > 0
    && formDateRange?.some((date) => date?.isValid() && date.format(claimDateFormat) < moscowNow);

  // Only employee, type and effective period trigger the availability request.
  const overlapKey = open && props.opened && editMode === 'create' && hasValidClaimPeriod
    ? JSON.stringify(buildSubmissionClaims().map(({ users, skud_current_state_id, start, end }) => ({ users, skud_current_state_id, start, end })))
    : '';
  currentOverlapKey.current = overlapKey;

  const requestOverlapCheck = (claims, signal) => checkClaimOverlaps(claims, async (data) => {
    const response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/checkoverlap`, {
      data, _token: CSRF_TOKEN,
    }, { signal });
    return response.data;
  });

  useEffect(() => {
    if (!overlapKey) {
      setOverlapCheck({ key: '', status: 'idle', conflicts: [] });
      return;
    }
    const controller = new AbortController();
    setOverlapCheck({ key: overlapKey, status: 'checking', conflicts: [] });
    const timer = setTimeout(async () => {
      try {
        const conflicts = await requestOverlapCheck(JSON.parse(overlapKey), controller.signal);
        if (!controller.signal.aborted && currentOverlapKey.current === overlapKey) {
          setOverlapCheck({ key: overlapKey, status: conflicts.length ? 'conflict' : 'clear', conflicts });
        }
      } catch (error) {
        if (!controller.signal.aborted && currentOverlapKey.current === overlapKey) {
          setOverlapCheck({ key: overlapKey, status: 'error', conflicts: [] });
        }
      }
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [overlapKey]);

  const overlapIsCurrent = overlapCheck.key === overlapKey;
  const createBlocked = editMode === 'create' && (
    !overlapKey || !overlapIsCurrent || overlapCheck.status !== 'clear'
  );

  const handleSubmitForm = async () => {
    if (!props.on_send || submissionPending.current || !hasValidClaimPeriod || createBlocked) return;
    submissionPending.current = true;
    setIsSubmitting(true);
    setSubmissionError('');
    const key = overlapKey;
    try {
      const claims = buildSubmissionClaims();
      if (editMode === 'create') {
        // Recheck immediately before saving; form availability may have changed.
        const conflicts = await requestOverlapCheck(JSON.parse(key));
        if (currentOverlapKey.current !== key) return;
        if (conflicts.length) {
          setOverlapCheck({ key, status: 'conflict', conflicts });
          return;
        }
      }
      let saved;
      try {
        saved = await props.on_send(claims.length === 1 ? claims[0] : claims, editMode);
      } catch (error) {
        setSubmissionError(Object.values(error.response?.data?.errors || {}).flat().join(' ') || error.response?.data?.message || 'Не удалось сохранить заявку');
        return;
      }
      if (saved === false) {
        if (editMode === 'create' && currentOverlapKey.current === key) {
          const conflicts = await requestOverlapCheck(JSON.parse(key));
          if (currentOverlapKey.current === key) setOverlapCheck({ key, status: conflicts.length ? 'conflict' : 'clear', conflicts });
        }
        return;
      }
      setOpen(false);
    } catch (error) {
      if (editMode === 'create' && currentOverlapKey.current === key) {
        setOverlapCheck({ key, status: 'error', conflicts: [] });
      }
    } finally {
      submissionPending.current = false;
      setIsSubmitting(false);
    }
  };

  const handleTransferClaim = () => {
    const sourceClaimId = effectiveItemId;
    const claimUserId = userCard?.user_id ?? props.data?.user_id ?? props.data?.id;
    if (!props.on_send || !sourceClaimId || !claimUserId || !transferDateRange?.[0] || !transferDateRange?.[1]) {
      return;
    }

    const baseInfo = parseClaimInfo(props.data?.info);
    const transferStamp = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const oldClaimUpdate = {
      ...props.data,
      id: sourceClaimId,
      deleted: true,
      is_active: 0,
      rescheduled: true,
      is_rescheduled: true,
      rescheduled_at: transferStamp,
      info: {
        ...baseInfo,
        rescheduled: true,
        rescheduled_role: 'source',
        rescheduled_at: transferStamp,
      },
    };
    const newClaim = {
      ...buildClaimPayload(transferDateRange, [claimUserId]),
      rescheduled: true,
      is_rescheduled: true,
      rescheduled_from_claim_id: sourceClaimId,
      info: {
        ...buildClaimInfo(),
        rescheduled: true,
        rescheduled_role: 'target',
        rescheduled_from_claim_id: sourceClaimId,
      },
    };

    props.on_send({ update: oldClaimUpdate, create: newClaim }, 'transfer');
    setTransferOpen(false);
    setOpen(false);
  };

  useEffect(()=>{
    // console.log('HELLOFD');
    if (effectiveFormUsers.length > 0){
      setFormValid(true);
    } else {
      setFormValid(false);
    }
  },[effectiveFormUsers]);

  const handleGetBack = () => {
    if (props.on_get_back){
      setOpen(false);
      props.on_get_back(itemId);
    }
  }
  const handleApproveClaim = ()=>{
    if (props.on_approve){
      props.on_approve(itemId, userCard);
    }
    setOpen(false);
  }
  const handleDeclineClaim = ()=>{
    if (props.on_decline){
      props.on_decline(itemId,userCard);
    }
    setOpen(false);
  }

  const renderReadDateTime = (value) => {
    if (!value) {
      return <span className="sk-claim-read-date-value">-</span>;
    }

    return (
      <span className="sk-claim-read-date-time">
        <span className="sk-claim-read-date-value">{formatMoscowDateTime(value, 'DD.MM.YYYY')}</span>
        <span className="sk-claim-read-time-value">{formatMoscowDateTime(value, 'HH:mm')}</span>
      </span>
    );
  };

  const renderReadDate = (value) => (
    <span className="sk-claim-read-date-value">
      {value ? formatMoscowDateTime(value, 'DD.MM.YYYY') : '-'}
    </span>
  );

  const renderReadRange = (start, end, renderValue) => (
    <div className="sk-claim-read-range">
      {renderValue(start)}
      <span className="sk-claim-read-range-separator">—</span>
      {renderValue(end)}
    </div>
  );

  const drawerTitleText = `${itemId ? ("Заявка #" + itemId) : 'Новая заявка'}:  ${pageTitle}`;
  const drawerStatusIconName = props.data?.skud_current_state?.icon ?? props.data?.state_icon;

  return (
    <>
      
      <Drawer
        title={(
          <span className="sk-claimeditor-drawer-title">
            <UserStatusLucideIconsController
              IdState={formType}
              IconName={drawerStatusIconName}
              size={19}
              strokeWidth={2.2}
            />
            <span>{drawerTitleText}</span>
          </span>
        )} //props.claim_type
        closable={false}
        extra={(
          <Button
            type="text"
            icon={<CloseOutlined />}
            onClick={onClose}
            className="sk-claimeditor-drawer-close"
            aria-label="Close"
          />
        )}
        width={720}
        onClose={onClose}
        open={open}
        styles={{
          body: {
            paddingBottom: 80,
          },
          header: {
            background: pageСolor,
          }
        }}
        // extra={
        //   <Space>
        //     <Button onClick={onClose}>Cancel</Button>
        //     <Button onClick={handleSubmitForm} type="primary">
        //       Submit
        //     </Button>
        //   </Space>
        // }
      >
        <div style={{display: 'flex', flexDirection: 'column'}} className={`${editMode === 'read' ? 'sk-claim-read' : ''}`} >
          {usersLoadError && <Alert type="error" showIcon message={usersLoadError} />}

        <div>
          <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Сотрудник</span>
                {shouldShowUserSelect ? (
                  <Select
                    mode="multiple"
                    allowClear
                    style={{ width: '100%' }}
                    placeholder={'Имя пользователя'}
                    value={effectiveFormUsers}
                    options={userList}
                    loading={usersLoading}
                    disabled={usersLoading || Boolean(usersLoadError)}
                    onChange={setFormUsers}
                    optionFilterProp="searchLabel" // ищет по этому полю!
                    showSearch
                  />
                ) : (

                  <div className='sk-flex-space'>
                    <div className={'sk-contend-um'} >
                      {editMode === 'create' ? currentUserName : `${props.data?.usr_surname} ${props.data?.usr_name} ${props.data?.usr_patronymic}`}
                    </div>
                  </div>
                )}

            </div>

            {/* Диапазон дат с временем */}
            {formType === 7 && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Начало и окончание</span>
              <div className={'sk-flex-space'}>
              {editMode === 'read' ? (
                renderReadRange(formDateRange[0], formDateRange[1], renderReadDateTime)
              ):(
                <>
                  {isFullWorkDay && isMultiUserFullWorkDay ? (
                    <DatePicker.RangePicker
                        format="DD.MM.YYYY"
                        style={{ width: '100%' }}
                        value={formDateRange}
                        onChange={handleDateOnlyRangeChange}
                    />
                  ) : (
                    <DatePicker.RangePicker
                        showTime
                        showSecond={false}
                        format="DD.MM.YYYY HH:mm"
                        style={{ width: '100%' }}
                        value={formDateRange}
                        disabled={isFullWorkDay}
                        onChange={setFormDateRange}
                    />
                  )}
                  {editMode === 'create' && effectiveFormUsers.length === 1 && (
                    <Button
                        type={isFullWorkDay ? 'primary' : 'default'}
                        disabled={!canUseFullWorkDay}
                        onClick={handleToggleFullWorkDay}
                    >
                      Весь день
                    </Button>
                  )}
                  {editMode === 'create' && effectiveFormUsers.length > 1 && (
                    <Button
                        type={isFullWorkDay ? 'primary' : 'default'}
                        disabled={!canUseFullWorkDay}
                        onClick={handleToggleFullWorkDay}
                    >
                      Весь день
                    </Button>
                  )}
                  {/*<Button
                  onClick={()=>{setFormDateRange([formDateRange[0], formDateRange[0]])}}
                  >Сравнять</Button>*/}
                </>
              )}
              </div>
            </div>
            )}


            {/* Диапазон дат */}
            {isSingleDayTimeClaim && (
              <div className={'sk-claimeditor-drawer-row '}>
                <div className={'sk-flex-space'}>
                  {editMode === 'read' ? (
                    renderReadRange(formDateRange[0], formDateRange[1], renderReadDateTime)
                  ) : (
                    <div style={{display: 'grid', gridTemplateColumns: '48% 48%', gridGap: '0px 4%', width: '100%'}}>
                      <div>
                        <span className={'sk-usp-filter-col-label sk-labed-um'}>Дата</span>
                        <DatePicker
                          format="DD.MM.YYYY"
                          style={{ width: '100%' }}
                          value={formDateRange?.[0]}
                          onChange={handleLocalTripDateChange}
                        />
                      </div>
                      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'end'}}>
                        <div>
                          <span className={'sk-usp-filter-col-label sk-labed-um'}>Начало</span>
                          <TimePicker
                            format="HH:mm"
                            showSecond={false}
                            minuteStep={5}
                            needConfirm={false}
                            style={{ width: '100%' }}
                            value={formDateRange?.[0]}
                            disabled={isFullWorkDay}
                            onChange={handleLocalTripStartTimeChange}
                          />
                        </div>
                        <div>
                          <span className={'sk-usp-filter-col-label sk-labed-um'}>Окончание</span>
                          <TimePicker
                            format="HH:mm"
                            showSecond={false}
                            minuteStep={5}
                            needConfirm={false}
                            style={{ width: '100%' }}
                            value={formDateRange?.[1]}
                            disabled={isFullWorkDay}
                            onChange={handleLocalTripEndTimeChange}
                          />
                        </div>
                        <Button
                          type={isFullWorkDay ? 'primary' : 'default'}
                          disabled={!canUseFullWorkDay}
                          onClick={handleToggleFullWorkDay}
                        >
                          Весь день
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(formType === 10 || formType === 6) && (
              <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Начальная и конечная даты</span>
                <div className={'sk-flex-space'}>
                {editMode === 'read' ? (
                renderReadRange(formDateRange[0], formDateRange[1], renderReadDate)
              ):(
                <>
                  <DatePicker.RangePicker
                    format="DD.MM.YYYY"
                    style={{ width: '100%' }}
                    value={formDateRange}
                    onChange={(dates) => setFormDateRange(dates ? [dates[0], dates[1].endOf('day')] : [null, null])}
                  />
                  {/*{editMode !== 'read' && (
                  <Button
                    onClick={()=>{setFormDateRange([formDateRange[0], formDateRange[0].clone().endOf('day')])}}
                  >Сравнять</Button>
                  )}*/}
                </>
              )}
              </div>
            </div>
            )}


            {/* Просто дата */}
            {(formType === 11 || formType === 13 || (formType === 24 && !usesTimeBank)) && (
              <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Дата события</span>
              {editMode === 'read' ? (
                <>
                    <div className={'sk-contend-um'}>{renderReadDate(formDateRange[0])}</div>
                </>
              ):(
                <>
                <DatePicker
                  readOnly={editMode === 'read'}
                  style={{ width: '100%' }}
                  value={formDateRange[0]}
                  onChange={(date)=>{date && setFormDateRange([date, date.clone().endOf('day')])}}
                  format="DD.MM.YYYY"
                />
                </>
              )}

              </div>
            )}

            {Number(formType) === 24 && <>
              <div className="sk-claimeditor-drawer-row">
                <span className="sk-usp-filter-col-label sk-labed-um">Основание отгула</span>
                <Select style={{ width: '100%' }} disabled={editMode === 'read'} value={usesTimeBank}
                  onChange={setUsesTimeBank} options={[{ value: true, label: 'Из банка времени' }, { value: false, label: 'Другое обоснование' }]} />
              </div>
              {usesTimeBank && <div className="sk-claimeditor-drawer-row">
                <span className="sk-usp-filter-col-label sk-labed-um">Начало и окончание</span>
                {editMode === 'read' ? renderReadRange(formDateRange[0], formDateRange[1], renderReadDateTime) : (
                  <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <DatePicker.RangePicker
                      style={{ width: '100%' }}
                      allowClear={false}
                      showTime={{ format: 'HH:mm', minuteStep: 60 }}
                      format="DD.MM.YYYY HH:mm"
                      value={formDateRange}
                      onChange={(dates) => setFormDateRange(dates.map(date => date.startOf('minute')))}
                    />
                    <Button onClick={() => setFormDateRange([formDateRange[0].startOf('day'), formDateRange[1].endOf('day')])}>Весь рабочий день по графику</Button>
                    <Typography.Text type="secondary">Частичный отгул — с шагом один час. Полный день рассчитывается сервером по графику без обеда. Если графика нет, списывается весь указанный интервал: задайте точное время начала и окончания.</Typography.Text>
                  </Space>
                )}
              </div>}
            </>}

            {hasPastClaimDate && (
              <div className="sk-claimeditor-drawer-row">
                <Alert type="warning" showIcon message="Вы указали истекшую дату" />
              </div>
            )}

            {editMode === 'read'
              && props.data?.executed_time_count !== null
              && props.data?.executed_time_count !== undefined
              && (
              <div className={'sk-claimeditor-drawer-row '}>
                <span className={'sk-usp-filter-col-label sk-labed-um'}>Фактическое время исполнения</span>
                <div className={'sk-contend-um'}>
                  {formatSecondsAsTime(props.data.executed_time_count)}
                </div>
              </div>
            )}

        </div>

        {open && (!isTruthyFlag(props.current_user?.super) || Number(formType) === 13) && effectiveFormUsers.length === 1 && <TimeBankPanel
          key={`${effectiveFormUsers[0]}-${effectiveItemId ?? 'new'}-${editMode}`}
          userId={effectiveFormUsers[0]} claimId={editMode === 'create' ? null : effectiveItemId}
          debitStart={Number(formType) === 24 && usesTimeBank ? formDateRange?.[0]?.format('YYYY-MM-DD HH:mm:ss') : null}
          debitEnd={Number(formType) === 24 && usesTimeBank ? formDateRange?.[1]?.format('YYYY-MM-DD HH:mm:ss') : null}
          claimType={formType} readOnly={editMode !== 'read'} />}

        {detailsHidden ? (
          <Alert type="info" showIcon message="Подробности заявки доступны только сотруднику и его руководителям" />
        ) : (
          <>
        <div style={{display:'grid', gridTemplateColumns: '48% 48%', gridGap: '0px 4%'}}>
            {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Место назначения</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formTargetPoint)}</div>
                    ) : (
                      <TextArea
                          readOnly={editMode === 'read'}
                          style={{ width: '100%', minHeight: '140px' }}
                          value={formTargetPoint}
                          onChange={(ev)=>{setFormTargetPoint(ev.target.value)}}
                          allowClear={true}
                          />

                    )}
            </div>
            )}
            {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Адрес</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formTargetAddress)}</div>
                    ) : (
                      <TextArea
                          readOnly={editMode === 'read'}
                          style={{ width: '100%', minHeight: '140px' }}
                          value={formTargetAddress}
                          onChange={(ev)=>{setFormTargetAddress(ev.target.value)}}
                          allowClear={true}
                          />

                    )}
            </div>
              )}
              {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Контактное лицо</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{formContactFace}</div>
                    ) : (
                      <Input
                        readOnly={editMode === 'read'}
                          style={{ width: '100%' }}
                          placeholder={'Имя пользователя'}
                          allowClear={true}
                          value={formContactFace}
                          onChange={(ev)=>{setFormContactFace(ev.target.value)}}
                          />

                    )}
            </div>
            )}
            {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Телефон контактного лица</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{formContactFacePhone}</div>
                    ) : (
                      <Input
                      readOnly={editMode === 'read'}
                          style={{ width: '100%' }}
                          placeholder={'Имя пользователя'}
                          allowClear={true}
                          value={formContactFacePhone}
                          onChange={(ev)=>{setFormContactFacePhone(ev.target.value)}}
                          />

                    )}
            </div>
            )}
            {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Количество поездок метро</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{formSubwayCount}</div>
                    ) : (
                      <Input
                        type='number'
                        min={0}
                        readOnly={editMode === 'read'}
                        style={{ width: '100%' }}
                        placeholder={'Имя пользователя'}
                        allowClear={true}
                        value={formSubwayCount}
                        onChange={(ev)=>{setFormSubwayCount(ev.target.value)}}
                        />
                    )}
            </div>
            )}

            {(formType === 7 || formType === 8) && (
            <div className={'sk-claimeditor-drawer-row '}>
              <span className={'sk-usp-filter-col-label sk-labed-um'}>Количество поездок на наземном трансп.</span>
              {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{formBusCount}</div>
                    ) : (
                <Input
                    readOnly={editMode === 'read'}
                    type='number'
                    min={0}
                    style={{ width: '100%' }}
                    placeholder={'Имя пользователя'}
                    allowClear={true}
                    value={formBusCount}
                    onChange={(ev)=>{setFormBusCount(ev.target.value)}}
                    />
                    )}
            </div>
            )}

        </div>



        <div>
        {formType === 9 && (
          <div>
            <div className={'sk-claimeditor-drawer-row '}>
                <span className={'sk-usp-filter-col-label sk-labed-um'}>Причина</span>
                {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formReason)}</div>
                    ) : (

                    <TextArea
                      readOnly={editMode === 'read'}
                        style={{ width: '100%', minHeight: '140px' }}
                        allowClear={true}
                        value={formReason}
                        onChange={(ev)=>{setFormReason(ev.target.value)}}
                        />
                    )}
              </div>
          </div>
        )}

          {formType === 6 && (
            <div>
              <div className={'sk-claimeditor-drawer-row '}>
                  <span className={'sk-usp-filter-col-label sk-labed-um'}>Описание, доп. информация</span>
                  {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formDescription)}</div>
                    ) : (
                      <TextArea
                        readOnly={editMode === 'read'}
                          style={{ width: '100%', minHeight: '140px' }}
                          allowClear={true}
                          value={formDescription}
                          onChange={(ev)=>{setFormDescription(ev.target.value)}}
                          />
                    )}
                </div>
            </div>
          )}

          {(formType === 7 || formType === 8 || formType === 10 || formType === 13) && (
            <div>
              <div className={'sk-claimeditor-drawer-row '}>
                  <span className={'sk-usp-filter-col-label sk-labed-um'}>{formType === 10 ? 'Комментарий' : 'Цель'}</span>
                  {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formComment)}</div>
                    ) : (
                    <TextArea
                      readOnly={editMode === 'read'}
                        style={{ width: '100%', minHeight: '140px' }}
                        allowClear={true}
                        value={formComment}
                        onChange={(ev)=>{setFormComment(ev.target.value)}}
                        />
                    )}
                </div>
            </div>
          )}

        {/* only for extra time */}
        {formType === 11 && (
            <div>
              <div className={'sk-claimeditor-drawer-row '}>
                  <span className={'sk-usp-filter-col-label sk-labed-um'}>Задача</span>
                  {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formTask)}</div>
                    ) : (

                      <TextArea
                        readOnly={editMode === 'read'}
                          style={{ width: '100%', minHeight: '140px' }}
                          allowClear={true}
                          value={formTask}
                          onChange={(ev)=>{setFormTask(ev.target.value)}}
                          />
                    )}
                </div>
            </div>
          )}
          {formType === 11 && (
            <div>
              <div className={'sk-claimeditor-drawer-row '}>
                  <span className={'sk-usp-filter-col-label sk-labed-um'}>Результат</span>
                    {editMode === 'read' ? (
                      <div className={'sk-contend-um'}>{nl2br(formResult)}</div>
                    ) : (
                      <TextArea
                          readOnly={editMode === 'read'}
                          style={{ width: '100%', minHeight: '140px' }}
                          allowClear={true}
                          value={formResult}
                          onChange={(ev)=>{setFormResult(ev.target.value)}}
                        />

                    )}
                </div>
            </div>
          )}
        </div>
          </>
        )}
          <br />

          {editMode === 'create' && overlapKey && (
            <div style={{ marginBottom: 12 }}>
              {(!overlapIsCurrent || overlapCheck.status === 'checking') && <Alert type="info" showIcon message="Проверяем пересечения заявок…" />}
              {overlapIsCurrent && overlapCheck.status === 'conflict' && <Alert type="error" showIcon message="Заявка пересекается с уже созданной" description={describeClaimConflicts(overlapCheck.conflicts, baseUserList)} />}
              {overlapIsCurrent && overlapCheck.status === 'error' && <Alert type="error" showIcon message="Не удалось проверить пересечения. Создание заявки недоступно." action={<Button size="small" onClick={async () => {
                const key = overlapKey;
                setOverlapCheck({ key, status: 'checking', conflicts: [] });
                try {
                  const conflicts = await requestOverlapCheck(JSON.parse(key));
                  if (currentOverlapKey.current === key) setOverlapCheck({ key, status: conflicts.length ? 'conflict' : 'clear', conflicts });
                } catch {
                  if (currentOverlapKey.current === key) setOverlapCheck({ key, status: 'error', conflicts: [] });
                }
              }}>Повторить</Button>} />}
            </div>
          )}
          {submissionError && <Alert type="error" showIcon message={submissionError} />}
          <div className={'sk-flex-space'}>
            <Button
              onClick={onClose}
              >Закрыть</Button>
            {editMode !== 'read' && (
              <div>
                {formValid || itemId ? (
                  <Button type={'primary'} onClick={handleSubmitForm} loading={isSubmitting} disabled={createBlocked || !hasValidClaimPeriod} block>Сохранить</Button>
                ): (
                  <Button danger disabled block>Сохранить</Button>
                            )} 
              </div>
            )}

            {editMode === 'read' && (
              <div className={'sk-flex'} style={{justifyContent: 'flex-end', gridGap: '0.5rem'}}>
                {isVacationTransferAvailable && (
                  <Popover
                    trigger="click"
                    open={transferOpen}
                    onOpenChange={setTransferOpen}
                    placement="topRight"
                    title="Новые даты отпуска"
                    content={(
                      <div style={{width: '320px'}}>
                        <DatePicker.RangePicker
                          format="DD.MM.YYYY"
                          style={{width: '100%'}}
                          value={transferDateRange}
                          onChange={(dates) => {
                            if (dates) {
                              setTransferDateRange([dates[0], dates[1].clone().endOf('day')]);
                            } else {
                              setTransferDateRange(null);
                            }
                          }}
                        />
                        <div style={{display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px'}}>
                          <Button onClick={() => setTransferOpen(false)}>Отмена</Button>
                          <Button
                            type="primary"
                            disabled={!transferDateRange?.[0] || !transferDateRange?.[1]}
                            onClick={handleTransferClaim}
                          >
                            OK
                          </Button>
                        </div>
                      </div>
                    )}
                  >
                    <Button>
                      Перенести
                    </Button>
                  </Popover>
                )}
                {allowBack && (
                  <Button 
                    danger
                    variant="outlined"
                    onClick={handleGetBack}
                  >Отозвать</Button>
                )}
                {allowApprove && (
                  <Button
                  color={'cyan'}
                  variant="outlined"
                  onClick={handleApproveClaim}
                  >Согласовать</Button>
                )}
                {allowDecline && (
                  <Button
                  variant="outlined"
                  color={'orange'}
                  onClick={handleDeclineClaim}
                  >Отклонить</Button>
                )}
                {allowEdit && (
                  <Button
                    onClick={()=>{setEditMode('update')}}
                    type={'primary'}
                    color={'primary'}
                  >Редактировать
                  </Button>
                )}
              </div>
            )}
          </div>


        </div>
      </Drawer>
    </>
  );
};
export default ClaimEditorDrawer;
